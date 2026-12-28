import { makeMatchKey, type MatchScores } from "@/lib/match-scores";
import {
  computeFreeScoreRankingGroups,
  computeTeamScoreRankingGroups,
  type PlayerScoreRankingEntry,
} from "@/lib/player-score-totals";
import type { ScoreMoment } from "@/lib/score-moments";
import { formatPlayerShortName, getTeamNameForPlayer } from "@/lib/team-stats";
import type { GeneratedSchedule, ScheduleMatch } from "@/lib/types";

/** 고른 이름은 이 기기에만 저장하고 서버나 이용 기록에는 남기지 않음 */
const keyFor = (eventId: string) => `tennis-me:${eventId}`;
const LAST_NAME_KEY = "tennis-me-last";
export const GUEST = "";

/** 저장된 선수, 게스트면 빈 문자열, 고른 적 없으면 null */
export function readMyPlayer(eventId: string): string | null {
  try {
    return window.localStorage.getItem(keyFor(eventId));
  } catch {
    return null;
  }
}

export function readLastName(): string | null {
  try {
    return window.localStorage.getItem(LAST_NAME_KEY);
  } catch {
    return null;
  }
}

export function saveMyPlayer(eventId: string, player: string, displayName: string): void {
  try {
    window.localStorage.setItem(keyFor(eventId), player);
    if (player) window.localStorage.setItem(LAST_NAME_KEY, displayName);
  } catch {
    // 저장소를 쓸 수 없는 브라우저: 이번 화면에서만 기억
  }
}

type PlayableMatch = ScheduleMatch & { teamA: [string, string]; teamB: [string, string] };

const playable = (schedule: ScheduleMatch[]) =>
  schedule.filter((m): m is PlayableMatch => !m.empty && !!m.teamA && !!m.teamB);
const sideOf = (match: PlayableMatch, player: string) =>
  match.teamA.includes(player) ? "teamA" : match.teamB.includes(player) ? "teamB" : null;

export interface MyNextMatch {
  key: string;
  time: string;
  court: number;
  partner: string;
  rivals: [string, string];
  /** 앞에 점수가 안 들어온 시간대 수. 0이면 지금 칠 차례 */
  slotsAhead: number;
}

/** 아직 점수가 없는 내 첫 경기. 실제 시각이 아니라 점수 입력 상황으로 차례를 셈 */
export function findMyNextMatch(
  generated: GeneratedSchedule,
  scores: MatchScores,
  player: string
): MyNextMatch | null {
  const open = playable(generated.schedule).filter((m) => !scores[makeMatchKey(m.time, m.court)]);
  const mine = open
    .filter((m) => sideOf(m, player))
    .sort((a, b) => generated.slots.indexOf(a.time) - generated.slots.indexOf(b.time))[0];
  if (!mine) return null;
  const slot = generated.slots.indexOf(mine.time);
  const side = sideOf(mine, player)!;
  const [first, second] = mine[side];
  return {
    key: makeMatchKey(mine.time, mine.court),
    time: mine.time,
    court: mine.court,
    partner: first === player ? second : first,
    rivals: mine[side === "teamA" ? "teamB" : "teamA"],
    slotsAhead: new Set(open.map((m) => m.time).filter((time) => generated.slots.indexOf(time) < slot)).size,
  };
}

/** 순위표에 보이는 순위 그대로. 아직 친 경기가 없으면 null */
function findMyRank(
  generated: GeneratedSchedule,
  scores: MatchScores,
  player: string
): { rank: number; label: string } | null {
  const { schedule, teamInfo, males, females } = generated;
  const groups = teamInfo
    ? computeTeamScoreRankingGroups(schedule, scores, teamInfo)
    : [computeFreeScoreRankingGroups(schedule, scores, males, females)];
  for (const group of groups) {
    for (const [gender, items] of [["남자", group.males], ["여자", group.females]] as [string, PlayerScoreRankingEntry[]][]) {
      const index = items.findIndex((item) => item.player === player);
      if (index < 0) continue;
      if (items[index].scoredMatches === 0) return null;
      return { rank: index + 1, label: group.teamName ? `${group.teamName} ${gender}` : gender };
    }
  }
  return null;
}

/** 새로 들어온 점수 중 나와 관련된 소식. 점수 수정·삭제만 있었으면 빈 배열 */
export function findMyMoments(
  generated: GeneratedSchedule,
  before: MatchScores,
  after: MatchScores,
  player: string
): ScoreMoment[] {
  const nameOf = (name: string) =>
    generated.teamInfo ? formatPlayerShortName(name, getTeamNameForPlayer(name, generated.teamInfo)) : name;
  const me = nameOf(player);
  const matches = playable(generated.schedule);
  const added = matches.filter((m) => {
    const key = makeMatchKey(m.time, m.court);
    return after[key] && !before[key];
  });
  if (added.length === 0) return [];

  const moments: ScoreMoment[] = [];
  const oldRank = findMyRank(generated, before, player);
  const newRank = findMyRank(generated, after, player);
  const mine = added.filter((m) => sideOf(m, player));

  if (mine.length > 0 && newRank) {
    const match = mine[mine.length - 1];
    const { a, b } = after[makeMatchKey(match.time, match.court)];
    const [own, opp] = sideOf(match, player) === "teamA" ? [a, b] : [b, a];
    const moved = oldRank && oldRank.rank !== newRank.rank;
    moments.push({
      id: "my-result",
      art: own > opp ? "medal" : own < opp ? "bloom" : "handshake",
      title:
        own > opp ? `${me}님, ${own}:${opp} 승리!` : own < opp ? `${me}님, ${own}:${opp} 아쉬워요` : `${me}님, ${own}:${opp} 무승부!`,
      text: moved
        ? `${newRank.label} ${oldRank.rank}위 → ${newRank.rank}위`
        : `지금 ${newRank.label} ${newRank.rank}위예요.`,
    });
  } else if (oldRank && newRank && oldRank.rank !== newRank.rank && Math.min(oldRank.rank, newRank.rank) <= 3) {
    const up = newRank.rank < oldRank.rank;
    moments.push({
      id: "my-rank",
      art: up ? "stairs" : "surf",
      title: up ? `${me}님, 순위가 올랐어요!` : `${me}님, 추격당하고 있어요!`,
      text: `${newRank.label} ${oldRank.rank}위 → ${newRank.rank}위`,
    });
  }

  const oldNext = findMyNextMatch(generated, before, player);
  const next = findMyNextMatch(generated, after, player);
  const turn = next && next.slotsAhead <= 1 ? next.slotsAhead : null;
  if (next && turn !== null && !(oldNext?.key === next.key && oldNext.slotsAhead <= turn)) {
    moments.push({
      id: "my-turn",
      art: turn === 0 ? "alarm" : "ticket",
      title: turn === 0 ? `${me}님, 이제 칠 차례예요!` : `${me}님, 다음 차례예요!`,
      text: `코트${next.court}, ${nameOf(next.partner)}님과 한 팀`,
    });
  } else if (oldNext && !next) {
    moments.push({ id: "my-done", art: "finish", title: `${me}님, 오늘 경기 끝!`, text: "수고했어요. 다 끝나면 결과 카드가 나와요." });
  }
  return moments;
}
