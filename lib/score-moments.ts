import { computePlayerDoubleFaults, DOUBLE_FAULT_FINE_WON } from "@/lib/double-fault-totals";
import { makeMatchKey, type MatchScores } from "@/lib/match-scores";
import { computePlayerScoreTotals, type PlayerScoreTotal } from "@/lib/player-score-totals";
import { getLeadingName } from "@/lib/score-ranking";
import { formatPlayerShortName, getTeamNameForPlayer } from "@/lib/team-stats";
import { computeTeamScoreTotals, getLeadingTeamName } from "@/lib/team-score-totals";
import type { GeneratedSchedule, ScheduleMatch } from "@/lib/types";

/** 점수가 들어온 순간 잠깐 보여주는 알림 */
export interface ScoreMoment {
  id: string;
  /** 결과 카드 그림 중 하나 (lib/title-art.ts) */
  art: string;
  title: string;
  text: string;
}

const MAX_MOMENTS = 2;
/** 초반엔 경기마다 1등이 바뀌므로, 이만큼 진행된 뒤부터 알림 */
const LEADER_MIN_PROGRESS = 0.3;
const FINE_STEP_WON = 5_000;

type PlayedMatch = ScheduleMatch & { teamA: [string, string]; teamB: [string, string] };

/**
 * 점수가 바뀌기 전후를 비교해 알릴 만한 순간을 중요한 순서로 최대 2개 고름.
 * 점수 수정·삭제만 있었거나 모든 경기가 끝났으면(완료 창이 따로 뜸) 빈 배열
 */
export function findScoreMoments(
  generated: GeneratedSchedule,
  before: MatchScores,
  after: MatchScores,
  { allowTease }: { allowTease: boolean }
): ScoreMoment[] {
  const { schedule, teamInfo } = generated;
  const matches = schedule.filter((m): m is PlayedMatch => !m.empty && !!m.teamA && !!m.teamB);
  const keyOf = (m: PlayedMatch) => makeMatchKey(m.time, m.court);
  const added = matches.filter((m) => after[keyOf(m)] && !before[keyOf(m)]);
  const left = matches.filter((m) => !after[keyOf(m)]);
  const total = matches.length;
  const doneAfter = total - left.length;
  const doneBefore = matches.filter((m) => before[keyOf(m)]).length;
  if (added.length === 0 || left.length === 0 || doneAfter <= doneBefore) return [];

  const nameOf = (player: string) =>
    teamInfo ? formatPlayerShortName(player, getTeamNameForPlayer(player, teamInfo)) : player;
  const pair = (players: [string, string]) => players.map(nameOf).join("·");
  const moments: ScoreMoment[] = [];

  if (left.length === 1) {
    moments.push({
      id: "last-one",
      art: "final",
      title: "이제 딱 한 경기 남았어요!",
      text: `${pair(left[0].teamA)} vs ${pair(left[0].teamB)}`,
    });
  }

  const totalsBefore = new Map(computePlayerScoreTotals(schedule, before).map((t) => [t.player, t]));
  const totalsAfter = new Map(computePlayerScoreTotals(schedule, after).map((t) => [t.player, t]));

  if (doneAfter >= Math.max(2, Math.ceil(total * LEADER_MIN_PROGRESS))) {
    if (teamInfo) {
      const from = getLeadingTeamName(computeTeamScoreTotals(schedule, before, teamInfo));
      const teams = computeTeamScoreTotals(schedule, after, teamInfo);
      const to = getLeadingTeamName(teams);
      if (to && to !== from) {
        const [a, b] = teams[0].teamName === to ? teams : [teams[1], teams[0]];
        moments.push({
          id: "team-lead",
          art: "ace",
          title: from ? `${to} 역전!` : `${to} 앞서간다!`,
          text: `${a.wins}승 대 ${b.wins}승`,
        });
      }
    } else {
      for (const [label, players] of [["남자", generated.males], ["여자", generated.females]] as const) {
        const leader = (totals: Map<string, PlayerScoreTotal>) =>
          getLeadingName(players.flatMap((p) => totals.get(p) ?? []), (t) => t.player);
        const from = leader(totalsBefore);
        const to = leader(totalsAfter);
        if (!to || to === from || totalsAfter.get(to)!.wins === 0) continue;
        moments.push({
          id: `lead-${label}`,
          art: from ? "ace" : "king",
          title: from ? `${label} 1등이 바뀌었어요!` : `${nameOf(to)}, ${label} 단독 1등!`,
          text: from ? `${nameOf(from)} → ${nameOf(to)}` : `${totalsAfter.get(to)!.wins}승으로 선두예요.`,
        });
      }
    }
  }

  const faultsBefore = computePlayerDoubleFaults(schedule, before);
  const faultsAfter = computePlayerDoubleFaults(schedule, after);
  const sum = (faults: Map<string, number>) => [...faults.values()].reduce((n, count) => n + count, 0);
  const fineBefore = sum(faultsBefore) * DOUBLE_FAULT_FINE_WON;
  const fineAfter = sum(faultsAfter) * DOUBLE_FAULT_FINE_WON;
  const fineReached = Math.floor(fineAfter / FINE_STEP_WON) * FINE_STEP_WON;
  if (fineReached > fineBefore) {
    moments.push({
      id: "fine",
      art: "rich",
      title: `더블폴트 벌금 ${fineReached.toLocaleString("ko-KR")}원 돌파!`,
      text: "벌금 통이 점점 든든해져요.",
    });
  }
  if (allowTease) {
    const top = (faults: Map<string, number>) => {
      const best = Math.max(0, ...faults.values());
      const names = [...faults].filter(([, count]) => count === best).map(([player]) => player);
      return names.length === 1 ? { player: names[0], count: best } : null;
    };
    const from = top(faultsBefore);
    const to = top(faultsAfter);
    if (to && to.count >= 3 && to.player !== from?.player) {
      moments.push({
        id: "fault-king",
        art: "angel",
        title: `새로운 기부천사, ${nameOf(to.player)}!`,
        text: `더블폴트 ${to.count}개로 1등이에요.`,
      });
    }
  }

  // 한참 만에 열어 여러 경기가 한꺼번에 들어왔으면 경기별 소식은 건너뜀
  if (added.length <= 2) {
    for (const match of added) {
      const { a, b } = after[keyOf(match)];
      const winners = a > b ? match.teamA : b > a ? match.teamB : null;
      if (!winners) continue;
      if (Math.min(a, b) === 0) {
        moments.push({ id: "bagel", art: "bagel", title: "베이글 나왔습니다!", text: `${pair(winners)} 6:0 승리` });
      }
      for (const player of winners) {
        const old = totalsBefore.get(player);
        const now = totalsAfter.get(player)!;
        if (now.wins === 1 && (old?.losses ?? 0) >= 2) {
          moments.push({ id: `first-win-${player}`, art: "medal", title: `${nameOf(player)}, 드디어 첫 승!`, text: "모두 박수 부탁드려요." });
        } else if (now.wins >= 3 && now.losses === 0) {
          moments.push({ id: `streak-${player}`, art: "train", title: `${nameOf(player)}, 지는 법을 모르네요`, text: `${now.wins}승 무패 질주 중` });
        }
      }
      if (Math.abs(a - b) === 1) {
        moments.push({ id: "close", art: "card", title: "한 점 차 접전!", text: `${pair(winners)} 6:5 승리` });
      }
    }
  }

  if (doneBefore === 0) {
    moments.push({ id: "first", art: "alarm", title: "첫 점수가 들어왔어요!", text: `남은 경기는 ${left.length}개, 오늘도 파이팅!` });
  } else if (total >= 4 && doneBefore < total / 2 && doneAfter >= total / 2) {
    moments.push({ id: "half", art: "half", title: "벌써 절반 왔어요!", text: `${total}경기 중 ${doneAfter}경기 끝` });
  }

  return moments.slice(0, MAX_MOMENTS);
}
