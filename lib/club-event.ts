import type { ClubEvent, EventResult, Gender } from "@/lib/club";
import { fetchMatchScores } from "@/lib/match-scores-api";
import { makeMatchKey } from "@/lib/match-scores";
import { parseInputFromSearchParams } from "@/lib/parse-schedule-input";
import { areAllMatchesScored } from "@/lib/player-score-totals";
import { computePlayerTitles } from "@/lib/player-titles";
import { mergeRosterIntoInput } from "@/lib/roster";
import { fetchEventRoster } from "@/lib/roster-api";
import { fetchEventSchedule } from "@/lib/schedule-api";
import { generateSchedule, validateInput } from "@/lib/schedule";
import { applyManualSchedule, parseManualSchedule, rebuildManualGenerated } from "@/lib/schedule-manual";
import { applySlotOrder, parseSlotOrder } from "@/lib/slot-order";
import { formatPlayerShortName, getTeamNameForPlayer } from "@/lib/team-stats";
import { withRetry } from "@/lib/with-retry";

const SKIPPED_PARAMS = new Set(["name", "install", "saved"]);

/** 한글을 그대로 두어 짧게 저장 */
export function compactQuery(params: URLSearchParams): string {
  return [...params]
    .filter(([key]) => !SKIPPED_PARAMS.has(key))
    .map(([key, value]) => `${key}=${value.replace(/[%&+#]/g, encodeURIComponent)}`)
    .join("&");
}

const pad = (n: number) => String(n).padStart(2, "0");
export const toDateLabel = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** 자동 대진의 시드는 만든 시각이라 날짜로 씀. 알 수 없으면 오늘 */
export function describeEvent(params: URLSearchParams, title = ""): Omit<ClubEvent, "page"> {
  const seed = Number(params.get("seed"));
  const known = seed > Date.UTC(2024, 0, 1) && seed < Date.now() + 86_400_000;
  return {
    eid: params.get("eid") ?? "",
    q: compactQuery(params),
    date: toDateLabel(known ? new Date(seed) : new Date()),
    title: title || (params.get("name") ?? ""),
  };
}

/** 대진 링크로 대진·명단·점수를 불러와 경기 결과만 뽑음 (대진 화면과 같은 방식으로 복원) */
export async function loadEventResult(query: string): Promise<{ result: EventResult; title: string }> {
  const params = new URLSearchParams(query);
  const eid = params.get("eid")!;
  const { input: parsed, seed } = parseInputFromSearchParams(params);
  const [roster, saved, scores] = await Promise.all([
    withRetry(() => fetchEventRoster(eid)),
    withRetry(() => fetchEventSchedule(eid)),
    withRetry(() => fetchMatchScores(eid)),
  ]);

  const input = mergeRosterIntoInput(parsed, roster);
  const error = validateInput(input);
  if (error) throw new Error(error);

  let generated = generateSchedule(input, seed);
  const manual = saved?.mode === "manual" ? parseManualSchedule(saved.schedule) : null;
  if (manual) {
    generated =
      input.mode === "manual"
        ? rebuildManualGenerated(generated, manual, input)
        : applyManualSchedule(generated, manual, input);
  }
  const order = saved ? (saved.slotOrder ?? null) : parseSlotOrder(params.get("so"));
  const view = applySlotOrder(generated, scores, order);
  const { schedule, teamInfo, males } = view.generated;

  const names: EventResult["names"] = [];
  const indexOf = new Map<string, number>();
  const toIndex = (player: string): number => {
    const known = indexOf.get(player);
    if (known !== undefined) return known;
    const name = teamInfo ? formatPlayerShortName(player, getTeamNameForPlayer(player, teamInfo)) : player;
    const gender: Gender = males.includes(player) ? "M" : "F";
    // 이름을 등록하지 않은 자리 (남1, 여2)
    const index = !name || /^(남|여)\d+$/.test(name) ? -1 : names.push([name, gender]) - 1;
    indexOf.set(player, index);
    return index;
  };

  const slot = new Map(view.generated.slots.map((time, i) => [time, i]));
  const playable = schedule
    .filter((m) => !m.empty && m.teamA && m.teamB)
    .sort((a, b) => (slot.get(a.time) ?? 0) - (slot.get(b.time) ?? 0) || a.court - b.court);
  const matches = playable.flatMap((m) => {
    const players = [...m.teamA!, ...m.teamB!].map(toIndex);
    const score = view.scores[makeMatchKey(m.time, m.court)];
    if (!score) return [];
    const { a, b, df } = score;
    return [[...players, a, b, ...(df?.teamA ?? [0, 0]), ...(df?.teamB ?? [0, 0])]];
  });

  const titles: EventResult["titles"] = [];
  if (areAllMatchesScored(schedule, view.scores)) {
    const cards = computePlayerTitles(schedule, view.scores, {
      matchMinutes: input.matchMinutes,
      allowTease: saved?.hideTeaseTitles !== true,
      eventKey: eid,
    });
    for (const [player, card] of cards) {
      const index = toIndex(player);
      if (index >= 0) titles.push([index, card.id]);
    }
  }

  return {
    result: { at: Date.now(), names, matches, total: playable.length, titles },
    title: saved?.title ?? params.get("name") ?? "",
  };
}

const SETTLE_DAYS = 14;

/** 모임 뒤 2주까지는 점수가 바뀔 수 있어 다시 불러옴 */
export function needsRefresh(event: ClubEvent, result: EventResult | undefined): boolean {
  return !result || result.at < Date.parse(event.date) + SETTLE_DAYS * 86_400_000;
}

export const isSettled = (event: ClubEvent): boolean =>
  Date.now() >= Date.parse(event.date) + SETTLE_DAYS * 86_400_000;
