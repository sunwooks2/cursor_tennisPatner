import {
  emptyTypeCounts,
  incrementNestedCount,
  type MxdLimits,
  type TypeCountRecord,
} from "./schedule-common";
import type { GeneratedSchedule, MatchType, PlayerStat, ScheduleMatch } from "./types";

/** 대진표의 실제 경기로 인당 경기 수·유형별 횟수를 다시 셈 */
export function recountPlayerMatches(
  schedule: readonly ScheduleMatch[],
  playCount: Map<string, number>,
  typeCountByPlayer: Map<string, TypeCountRecord>
): void {
  for (const player of playCount.keys()) {
    playCount.set(player, 0);
    typeCountByPlayer.set(player, emptyTypeCounts());
  }
  for (const match of schedule) {
    if (match.empty || !match.type || !match.teamA || !match.teamB) continue;
    for (const player of [...match.teamA, ...match.teamB]) {
      playCount.set(player, (playCount.get(player) || 0) + 1);
      if (!typeCountByPlayer.has(player)) typeCountByPlayer.set(player, emptyTypeCounts());
      typeCountByPlayer.get(player)![match.type] += 1;
    }
  }
}

const REBALANCE_MAX_STEPS = 200;
/** 경기 수를 맞추려고 한 번에 휴식으로 비울 수 있는 최대 경기 수 */
const REMOVAL_MAX_MATCHES = 4;

/** [인당 경기 수 차이, 경기 수 제곱합, 혼복 최소/최대 위반 수, 혼복 횟수 제곱합] — 앞쪽이 우선 */
type RebalanceScore = [number, number, number, number];

interface MatchChange {
  match: ScheduleMatch;
  type: MatchType;
  teamA: [string, string];
  teamB: [string, string];
}

/** 한 번에 적용할 경기 변경 묶음 (같은 시간대 두 경기 간 교체는 2개) */
type RebalanceMove = MatchChange[];

function isPlayedMatch(match: ScheduleMatch): boolean {
  return !match.empty && !!match.type && !!match.teamA && !!match.teamB;
}

function matchTypeOfTeams(
  teamA: readonly string[],
  teamB: readonly string[],
  maleSet: ReadonlySet<string>
): MatchType | null {
  const maleA = teamA.filter((p) => maleSet.has(p)).length;
  const maleB = teamB.filter((p) => maleSet.has(p)).length;
  if (maleA === 2 && maleB === 2) return "MD";
  if (maleA === 0 && maleB === 0) return "WD";
  if (maleA === 1 && maleB === 1) return "MXD";
  return null;
}

/** 혼복 팀은 [남, 여] 순서로 맞춤 */
function orderTeam(
  team: [string, string],
  type: MatchType,
  maleSet: ReadonlySet<string>
): [string, string] {
  if (type === "MXD" && !maleSet.has(team[0])) return [team[1], team[0]];
  return team;
}

function isBetterScore(a: RebalanceScore, b: RebalanceScore): boolean {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

/**
 * 생성된 대진의 인당 총 경기 수 차이를 줄이는 보정 (혼복 최소/최대보다 우선).
 * - 같은 시간에 쉬는 같은 성별 선수와 교체
 * - 양 편에서 한 명씩 다른 성별로 바꿔 유형 변경 (혼복↔남복/여복) → 남녀 간 경기 수 이동
 * - 같은 시간 다른 경기의 같은 성별 선수끼리 맞교환 → 경기 수는 그대로, 혼복 횟수만 이동
 * - 위 방법으로 안 되면 경기 하나를 휴식으로 비워 경기 수 차이를 줄임 (예: 남7·여9 2코트)
 * 팀 대항이면 각 편은 같은 팀 선수로만 바꿈.
 */
export function rebalancePlayCounts(
  schedule: ScheduleMatch[],
  males: readonly string[],
  females: readonly string[],
  activeTypes: readonly MatchType[],
  limits: MxdLimits,
  teamOfPlayer?: ReadonlyMap<string, string>
): void {
  const maleSet = new Set(males);
  const players = [...males, ...females];
  const playCount = new Map(players.map((p) => [p, 0]));
  const typeCountByPlayer = new Map<string, TypeCountRecord>();
  recountPlayerMatches(schedule, playCount, typeCountByPlayer);
  const mxdCount = new Map(players.map((p) => [p, typeCountByPlayer.get(p)?.MXD ?? 0]));

  const score = (): RebalanceScore => {
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    let sumSquares = 0;
    let violations = 0;
    let mxdSquares = 0;
    for (const p of players) {
      const play = playCount.get(p) || 0;
      lo = Math.min(lo, play);
      hi = Math.max(hi, play);
      sumSquares += play * play;
      const mxd = mxdCount.get(p) || 0;
      if (limits.max !== null && mxd > limits.max) violations += mxd - limits.max;
      if (limits.min !== null && mxd < limits.min) violations += limits.min - mxd;
      mxdSquares += mxd * mxd;
    }
    return [hi - lo, sumSquares, violations, mxdSquares];
  };

  const applyCounts = (type: MatchType, matchPlayers: readonly string[], sign: 1 | -1) => {
    for (const p of matchPlayers) {
      playCount.set(p, (playCount.get(p) || 0) + sign);
      if (type === "MXD") mxdCount.set(p, (mxdCount.get(p) || 0) + sign);
    }
  };
  const applyMove = (move: RebalanceMove, sign: 1 | -1) => {
    for (const change of move) {
      const { match } = change;
      applyCounts(match.type!, [...match.teamA!, ...match.teamB!], sign === 1 ? -1 : 1);
      applyCounts(change.type, [...change.teamA, ...change.teamB], sign);
    }
  };

  const byTime = new Map<string, ScheduleMatch[]>();
  for (const match of schedule) {
    if (!isPlayedMatch(match)) continue;
    const bucket = byTime.get(match.time);
    if (bucket) bucket.push(match);
    else byTime.set(match.time, [match]);
  }

  const canReplace = (from: string, to: string) =>
    !teamOfPlayer || teamOfPlayer.get(from) === teamOfPlayer.get(to);

  function* movesFor(match: ScheduleMatch, free: readonly string[]): Generator<RebalanceMove> {
    const teamA = match.teamA!;
    const teamB = match.teamB!;
    const type = match.type!;

    // 같은 성별 1명 교체
    for (const side of [0, 1] as const) {
      const team = side === 0 ? teamA : teamB;
      for (const idx of [0, 1] as const) {
        const out = team[idx];
        for (const inPlayer of free) {
          if (maleSet.has(inPlayer) !== maleSet.has(out) || !canReplace(out, inPlayer)) continue;
          const next: [string, string] = [team[0], team[1]];
          next[idx] = inPlayer;
          yield [
            side === 0
              ? { match, type, teamA: next, teamB: [teamB[0], teamB[1]] }
              : { match, type, teamA: [teamA[0], teamA[1]], teamB: next },
          ];
        }
      }
    }

    // 양 편에서 1명씩 다른 성별로 교체해 유형 변경
    for (const idxA of [0, 1] as const) {
      for (const idxB of [0, 1] as const) {
        const outA = teamA[idxA];
        const outB = teamB[idxB];
        if (maleSet.has(outA) !== maleSet.has(outB)) continue;
        for (const inA of free) {
          if (maleSet.has(inA) === maleSet.has(outA) || !canReplace(outA, inA)) continue;
          for (const inB of free) {
            if (inB === inA || maleSet.has(inB) === maleSet.has(outB) || !canReplace(outB, inB)) {
              continue;
            }
            const nextA: [string, string] = [teamA[0], teamA[1]];
            const nextB: [string, string] = [teamB[0], teamB[1]];
            nextA[idxA] = inA;
            nextB[idxB] = inB;
            const nextType = matchTypeOfTeams(nextA, nextB, maleSet);
            if (!nextType || !activeTypes.includes(nextType)) continue;
            yield [
              {
                match,
                type: nextType,
                teamA: orderTeam(nextA, nextType, maleSet),
                teamB: orderTeam(nextB, nextType, maleSet),
              },
            ];
          }
        }
      }
    }
  }

  /** 같은 시간대 두 경기에서 같은 성별 선수 맞교환 */
  function* swapsBetween(first: ScheduleMatch, second: ScheduleMatch): Generator<RebalanceMove> {
    const slotsOf = (match: ScheduleMatch) =>
      [0, 1, 2, 3].map((i) => ({
        team: i < 2 ? match.teamA! : match.teamB!,
        idx: i % 2,
        side: i < 2,
      }));
    for (const a of slotsOf(first)) {
      for (const b of slotsOf(second)) {
        const pa = a.team[a.idx];
        const pb = b.team[b.idx];
        if (maleSet.has(pa) !== maleSet.has(pb) || !canReplace(pa, pb)) continue;
        const replaced = (match: ScheduleMatch, side: boolean, idx: number, player: string) => {
          const team: [string, string] = side
            ? [match.teamA![0], match.teamA![1]]
            : [match.teamB![0], match.teamB![1]];
          team[idx] = player;
          return side
            ? {
                match,
                type: match.type!,
                teamA: team,
                teamB: [match.teamB![0], match.teamB![1]] as [string, string],
              }
            : {
                match,
                type: match.type!,
                teamA: [match.teamA![0], match.teamA![1]] as [string, string],
                teamB: team,
              };
        };
        yield [replaced(first, a.side, a.idx, pb), replaced(second, b.side, b.idx, pa)];
      }
    }
  }

  const countAtMax = () => {
    const counts = players.map((p) => playCount.get(p) || 0);
    const hi = Math.max(...counts);
    return counts.filter((c) => c === hi).length;
  };
  /**
   * 비우면 인당 경기 수 차이가 줄어드는 경기 묶음 (최대 REMOVAL_MAX_MATCHES개).
   * 가장 많이 뛴 선수가 많이 빠지는 경기부터 고르고, 차이가 줄지 않으면 하나도 비우지 않음.
   */
  const findRemovableMatches = (base: RebalanceScore) => {
    const removed: ScheduleMatch[] = [];
    const undo = () => {
      for (const match of removed) applyCounts(match.type!, [...match.teamA!, ...match.teamB!], 1);
    };
    let result: { matches: ScheduleMatch[]; score: RebalanceScore } | null = null;
    while (removed.length < REMOVAL_MAX_MATCHES) {
      let pick: { match: ScheduleMatch; key: [number, number, number] } | null = null;
      for (const slotMatches of byTime.values()) {
        for (const match of slotMatches) {
          if (removed.includes(match)) continue;
          const matchPlayers = [...match.teamA!, ...match.teamB!];
          applyCounts(match.type!, matchPlayers, -1);
          const next = score();
          const key: [number, number, number] = [next[0], countAtMax(), next[2]];
          applyCounts(match.type!, matchPlayers, 1);
          if (
            !pick ||
            key[0] < pick.key[0] ||
            (key[0] === pick.key[0] &&
              (key[1] < pick.key[1] || (key[1] === pick.key[1] && key[2] < pick.key[2])))
          ) {
            pick = { match, key };
          }
        }
      }
      if (!pick) break;
      applyCounts(pick.match.type!, [...pick.match.teamA!, ...pick.match.teamB!], -1);
      removed.push(pick.match);
      const next = score();
      if (next[0] < base[0]) {
        result = { matches: [...removed], score: next };
        break;
      }
    }
    undo();
    return result;
  };
  const removeMatch = (match: ScheduleMatch) => {
    applyCounts(match.type!, [...match.teamA!, ...match.teamB!], -1);
    const bucket = byTime.get(match.time)!;
    bucket.splice(bucket.indexOf(match), 1);
    match.empty = true;
    match.rest = true;
    delete match.type;
    delete match.teamA;
    delete match.teamB;
  };

  let current = score();
  for (let step = 0; step < REBALANCE_MAX_STEPS && (current[0] >= 2 || current[2] > 0); step += 1) {
    let bestMove = null as RebalanceMove | null;
    let bestScore = current;
    for (const slotMatches of byTime.values()) {
      const busy = new Set(slotMatches.flatMap((m) => [...m.teamA!, ...m.teamB!]));
      const free = players.filter((p) => !busy.has(p));
      const consider = (move: RebalanceMove) => {
        applyMove(move, 1);
        const next = score();
        applyMove(move, -1);
        if (isBetterScore(next, bestScore)) {
          bestScore = next;
          bestMove = move;
        }
      };
      slotMatches.forEach((match, i) => {
        if (free.length > 0) for (const move of movesFor(match, free)) consider(move);
        for (const other of slotMatches.slice(i + 1)) {
          for (const move of swapsBetween(match, other)) consider(move);
        }
      });
    }
    const move = bestMove;
    if (!move) {
      const removable = findRemovableMatches(current);
      if (!removable) break;
      removable.matches.forEach(removeMatch);
      current = removable.score;
      continue;
    }
    applyMove(move, 1);
    for (const change of move) {
      change.match.type = change.type;
      change.match.teamA = change.teamA;
      change.match.teamB = change.teamB;
    }
    current = bestScore;
  }
}

/** 생성된 대진을 복사해 경기 수 보정을 적용하고 통계를 다시 계산 */
export function rebalanceGeneratedSchedule(
  result: GeneratedSchedule,
  activeTypes: readonly MatchType[],
  limits: MxdLimits
): GeneratedSchedule {
  const schedule = result.schedule.map((match) => ({
    ...match,
    teamA: match.teamA ? ([...match.teamA] as [string, string]) : undefined,
    teamB: match.teamB ? ([...match.teamB] as [string, string]) : undefined,
  }));
  const info = result.teamInfo;
  const teamOfPlayer = info
    ? new Map<string, string>([
        ...[...info.teamAMales, ...info.teamAFemales].map((p): [string, string] => [p, "A"]),
        ...[...info.teamBMales, ...info.teamBFemales].map((p): [string, string] => [p, "B"]),
      ])
    : undefined;
  rebalancePlayCounts(schedule, result.males, result.females, activeTypes, limits, teamOfPlayer);

  const allPlayers = result.playerStats.map((stat) => stat.player);
  const playCount = new Map(allPlayers.map((p) => [p, 0]));
  const typeCountByPlayer = new Map<string, TypeCountRecord>();
  recountPlayerMatches(schedule, playCount, typeCountByPlayer);

  const partnerByPlayer = new Map<string, Map<string, number>>();
  const opponentByPlayer = new Map<string, Map<string, number>>();
  for (const match of schedule) {
    if (!isPlayedMatch(match)) continue;
    const [a1, a2] = match.teamA!;
    const [b1, b2] = match.teamB!;
    incrementNestedCount(partnerByPlayer, a1, a2);
    incrementNestedCount(partnerByPlayer, a2, a1);
    incrementNestedCount(partnerByPlayer, b1, b2);
    incrementNestedCount(partnerByPlayer, b2, b1);
    for (const a of [a1, a2]) {
      for (const b of [b1, b2]) {
        incrementNestedCount(opponentByPlayer, a, b);
        incrementNestedCount(opponentByPlayer, b, a);
      }
    }
  }

  const playerStats: PlayerStat[] = allPlayers.map((player) => ({
    player,
    totalMatches: playCount.get(player) || 0,
    typeCounts: typeCountByPlayer.get(player) || emptyTypeCounts(),
    partners: Object.fromEntries([...(partnerByPlayer.get(player) || new Map())]),
    opponents: Object.fromEntries([...(opponentByPlayer.get(player) || new Map())]),
  }));
  const counts = [...playCount.values()];

  return {
    ...result,
    schedule,
    playStat: { minPlay: Math.min(...counts), maxPlay: Math.max(...counts) },
    playerStats,
    teamInfo: info
      ? {
          ...info,
          teamATotalMatches: sumPlays(playCount, [...info.teamAMales, ...info.teamAFemales]),
          teamBTotalMatches: sumPlays(playCount, [...info.teamBMales, ...info.teamBFemales]),
        }
      : undefined,
  };
}

function sumPlays(playCount: ReadonlyMap<string, number>, players: readonly string[]): number {
  return players.reduce((acc, p) => acc + (playCount.get(p) || 0), 0);
}
