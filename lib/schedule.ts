import {
  buildPlayers,
  buildCourtPreferredTypes,
  computeCourtTypePenalty,
  computeMxdEqualityPenalty,
  computeMxdSharePenalty,
  computeTypeBalancePenalty,
  createSlotBusy,
  effectiveMxdHardMax,
  effectiveMxdLimits,
  COURT_TYPE_PENALTY_WEIGHT,
  emptyTypeCounts,
  excludeBusyPlayers,
  incrementNestedCount,
  isMatchSlotAvailable,
  makeRng,
  makeTimeSlots,
  occupySlotPlayers,
  optimizeCourtAssignmentsPerSlot,
  orderPlayersForType,
  orderTypesForCourt,
  pairKey,
  parseTypeLabel,
  SCHEDULE_CANDIDATE_ATTEMPTS,
  shouldPinCourtTypes,
  shouldCapPlayWithRest,
  targetEqualMxdMatches,
  targetTypeCounts,
  targetTypeQuotas,
  quotaTotal,
  toMinute,
  MXD_EQUALITY_PENALTY_WEIGHT,
  TYPE_BALANCE_PENALTY_WEIGHT,
  type MxdLimits,
  type RandFn,
  type TypeCountRecord,
} from "./schedule-common";
import { rebalanceGeneratedSchedule } from "./schedule-rebalance";
import { typesNeedFemale, typesNeedMale } from "./match-type-gender";
import { generateManualSchedule, validateManualInput } from "./schedule-manual";
import { generateTeamSchedule, validateTeamInput } from "./schedule-team";
import { formatTeamMatchText } from "./team-stats";
import type {
  GeneratedSchedule,
  MatchType,
  PlayerStat,
  ScheduleInput,
  ScheduleMatch,
  TeamScheduleInfo,
} from "./types";

interface MatchCandidate {
  type: MatchType;
  teamA: [string, string];
  teamB: [string, string];
  players: string[];
  score: number;
}

interface ScheduleState {
  playCount: Map<string, number>;
  partnerCount: Map<string, number>;
  oppCount: Map<string, number>;
  typeCountByPlayer: Map<string, TypeCountRecord>;
  matchSet: Set<string>;
}

function makeMatch(
  type: MatchType,
  males: string[],
  females: string[],
  state: ScheduleState,
  rand: RandFn,
  slotBusy: ReadonlySet<string>,
  activeTypes: readonly MatchType[],
  typeTargets: TypeCountRecord,
  mxdMax: number | null,
  preferredCourtType?: MatchType
): MatchCandidate | null {
  const needed =
    type === "MD" ? (["M", "M", "M", "M"] as const) : type === "WD" ? (["F", "F", "F", "F"] as const) : (["M", "M", "F", "F"] as const);
  const malePool = orderPlayersForType(
    excludeBusyPlayers(males, slotBusy),
    type,
    state.typeCountByPlayer,
    rand,
    mxdMax
  );
  const femalePool = orderPlayersForType(
    excludeBusyPlayers(females, slotBusy),
    type,
    state.typeCountByPlayer,
    rand,
    mxdMax
  );
  const selectedM: string[] = [];
  const selectedF: string[] = [];

  for (const token of needed) {
    const pool = token === "M" ? malePool : femalePool;
    const target = token === "M" ? selectedM : selectedF;
    const pick = pool.find(
      (name) => !target.includes(name) && !selectedM.includes(name) && !selectedF.includes(name)
    );
    if (!pick) return null;
    target.push(pick);
  }

  let teamA: [string, string];
  let teamB: [string, string];
  if (type === "MXD") {
    teamA = [selectedM[0], selectedF[0]];
    teamB = [selectedM[1], selectedF[1]];
  } else {
    const all = type === "MD" ? selectedM : selectedF;
    teamA = [all[0], all[1]];
    teamB = [all[2], all[3]];
  }

  const players = [...teamA, ...teamB];
  const playPenalty = players.reduce((acc, p) => acc + (state.playCount.get(p) || 0), 0);
  const partnerPenalty =
    (state.partnerCount.get(pairKey(teamA[0], teamA[1])) || 0) +
    (state.partnerCount.get(pairKey(teamB[0], teamB[1])) || 0);
  const oppPenalty =
    (state.oppCount.get(pairKey(teamA[0], teamB[0])) || 0) +
    (state.oppCount.get(pairKey(teamA[0], teamB[1])) || 0) +
    (state.oppCount.get(pairKey(teamA[1], teamB[0])) || 0) +
    (state.oppCount.get(pairKey(teamA[1], teamB[1])) || 0);
  const duplicatePenalty = state.matchSet.has(
    `${type}:${pairKey(teamA[0], teamA[1])}#${pairKey(teamB[0], teamB[1])}`
  )
    ? 1000
    : 0;
  const typeBalancePenalty = computeTypeBalancePenalty(
    players,
    type,
    state.typeCountByPlayer,
    activeTypes,
    males
  );
  const mxdEqualityPenalty = computeMxdEqualityPenalty(
    players,
    type,
    state.typeCountByPlayer,
    males,
    females,
    activeTypes
  );
  const mxdSharePenalty = computeMxdSharePenalty(
    type,
    state.typeCountByPlayer,
    activeTypes,
    typeTargets
  );
  const courtTypePenalty = computeCourtTypePenalty(type, preferredCourtType);

  const projectedCounts = new Map(state.playCount);
  for (const p of players) {
    projectedCounts.set(p, (projectedCounts.get(p) || 0) + 1);
  }
  const projectedValues = [...projectedCounts.values()];
  const projectedMax = Math.max(...projectedValues);
  const projectedMin = Math.min(...projectedValues);
  const spreadPenalty = projectedMax - projectedMin;
  const mean = projectedValues.reduce((acc, v) => acc + v, 0) / projectedValues.length;
  const variancePenalty = projectedValues.reduce((acc, v) => {
    const diff = v - mean;
    return acc + diff * diff;
  }, 0);

  return {
    type,
    teamA,
    teamB,
    players,
    score:
      spreadPenalty * 100000 +
      variancePenalty * 10000 +
      playPenalty * 20 +
      partnerPenalty * 5 +
      typeBalancePenalty * TYPE_BALANCE_PENALTY_WEIGHT +
      mxdEqualityPenalty * MXD_EQUALITY_PENALTY_WEIGHT +
      mxdSharePenalty +
      courtTypePenalty * COURT_TYPE_PENALTY_WEIGHT +
      oppPenalty * 3 +
      duplicatePenalty,
  };
}

function commitMatch(match: MatchCandidate, state: ScheduleState): void {
  for (const p of match.players) {
    state.playCount.set(p, (state.playCount.get(p) || 0) + 1);
    if (!state.typeCountByPlayer.has(p)) {
      state.typeCountByPlayer.set(p, emptyTypeCounts());
    }
    state.typeCountByPlayer.get(p)![match.type]++;
  }
  const p1 = pairKey(match.teamA[0], match.teamA[1]);
  const p2 = pairKey(match.teamB[0], match.teamB[1]);
  state.partnerCount.set(p1, (state.partnerCount.get(p1) || 0) + 1);
  state.partnerCount.set(p2, (state.partnerCount.get(p2) || 0) + 1);
  for (const a of match.teamA) {
    for (const b of match.teamB) {
      const k = pairKey(a, b);
      state.oppCount.set(k, (state.oppCount.get(k) || 0) + 1);
    }
  }
  state.matchSet.add(`${match.type}:${p1}#${p2}`);
}

export function generateFreeSchedule(input: ScheduleInput, seed: number): GeneratedSchedule {
  const rand = makeRng(seed);
  const males = typesNeedMale(input.types)
    ? buildPlayers("남", input.maleCount, input.maleNames)
    : [];
  const females = typesNeedFemale(input.types)
    ? buildPlayers("여", input.femaleCount, input.femaleNames)
    : [];
  const slots = makeTimeSlots(input.startTime, input.endTime, input.matchMinutes);
  const totalMatches = slots.length * input.courtCount;

  const state: ScheduleState = {
    playCount: new Map(),
    partnerCount: new Map(),
    oppCount: new Map(),
    typeCountByPlayer: new Map(),
    matchSet: new Set(),
  };

  [...males, ...females].forEach((p) => {
    state.playCount.set(p, 0);
    state.typeCountByPlayer.set(p, emptyTypeCounts());
  });

  const schedule: ScheduleMatch[] = [];
  const enforceSlotUnique = input.courtCount >= 2;
  const mxdLimits = effectiveMxdLimits(input.types, input.mxdMin, input.mxdMax);
  const capQuotas = shouldCapPlayWithRest(males.length, females.length, totalMatches, input.types)
    ? targetTypeQuotas(males.length, females.length, totalMatches, mxdLimits)
    : null;
  const typeTargets =
    capQuotas ??
    targetTypeCounts(
      males.length,
      females.length,
      totalMatches,
      targetEqualMxdMatches(males.length, females.length, totalMatches, mxdLimits)
    );
  const mxdHardMax = effectiveMxdHardMax(
    males.length,
    females.length,
    typeTargets.MXD,
    mxdLimits.max
  );
  const committedTypes = emptyTypeCounts();
  const fillLimit = capQuotas ? quotaTotal(capQuotas) : totalMatches;
  const pinCourtTypes = shouldPinCourtTypes(input.courtCount, input.types.length);
  const courtPreferredTypes = pinCourtTypes
    ? buildCourtPreferredTypes(
        input.courtCount,
        input.types,
        (mxdLimits.min !== null || mxdLimits.max !== null) && fillLimit > 0
          ? typeTargets.MXD / fillLimit
          : null
      )
    : [];

  for (const time of slots) {
    const slotBusy = enforceSlotUnique ? createSlotBusy() : null;

    for (let court = 1; court <= input.courtCount; court += 1) {
      const filledCount = committedTypes.MD + committedTypes.WD + committedTypes.MXD;
      if (filledCount >= fillLimit) {
        schedule.push({ time, court, empty: true, rest: true });
        continue;
      }

      const candidates: MatchCandidate[] = [];
      const preferredCourtType = pinCourtTypes ? courtPreferredTypes[court - 1] : undefined;
      const typeRotation = orderTypesForCourt(input.types, preferredCourtType, rand);
      const slotBusyForMatch = slotBusy ?? new Set<string>();
      for (const type of typeRotation) {
        if (capQuotas && committedTypes[type] >= capQuotas[type]) continue;
        for (let i = 0; i < SCHEDULE_CANDIDATE_ATTEMPTS; i += 1) {
          const match = makeMatch(
            type,
            males,
            females,
            state,
            rand,
            slotBusyForMatch,
            input.types,
            typeTargets,
            mxdHardMax,
            preferredCourtType
          );
          if (match && isMatchSlotAvailable(match.players, slotBusyForMatch)) {
            candidates.push(match);
          }
        }
      }
      if (candidates.length === 0) {
        schedule.push({ time, court, empty: true });
        continue;
      }
      candidates.sort((a, b) => a.score - b.score);
      const winner = candidates[0];
      commitMatch(winner, state);
      committedTypes[winner.type] += 1;
      if (slotBusy) occupySlotPlayers(slotBusy, winner.players);
      schedule.push({
        time,
        court,
        type: winner.type,
        teamA: winner.teamA,
        teamB: winner.teamB,
      });
    }
  }

  if (pinCourtTypes) {
    optimizeCourtAssignmentsPerSlot(schedule, input.courtCount, courtPreferredTypes);
  }

  const playCounts = [...state.playCount.values()];
  const maxPlay = Math.max(...playCounts);
  const minPlay = Math.min(...playCounts);
  const partnerByPlayer = new Map<string, Map<string, number>>();
  const opponentByPlayer = new Map<string, Map<string, number>>();

  for (const match of schedule) {
    if (match.empty || !match.teamA || !match.teamB || !match.type) continue;
    const [a1, a2] = match.teamA;
    const [b1, b2] = match.teamB;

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

  const allPlayers = [...males, ...females];
  const playerStats: PlayerStat[] = allPlayers.map((player) => ({
    player,
    totalMatches: state.playCount.get(player) || 0,
    typeCounts: state.typeCountByPlayer.get(player) || emptyTypeCounts(),
    partners: Object.fromEntries([...(partnerByPlayer.get(player) || new Map())]),
    opponents: Object.fromEntries([...(opponentByPlayer.get(player) || new Map())]),
  }));

  return {
    mode: "free",
    slots,
    totalMatches,
    schedule,
    males,
    females,
    playStat: { minPlay, maxPlay },
    playerStats,
  };
}

/**
 * 인당 경기 수 차이가 2 이상이거나 혼복 최소/최대를 벗어나면 파생 시드로 다시 생성하고,
 * 그래도 남으면 선수 교체 보정까지 적용해 가장 나은 대진을 고름.
 * 우선순위: 인당 경기 수 차이 → 배정 실패 → 혼복 범위 위반
 */
const RAW_RETRY_ATTEMPTS = 16;
const REPAIR_RETRY_ATTEMPTS = 12;
const FAIRNESS_RETRY_SEED_STEP = 7919;

type Unfairness = [spread: number, failed: number, mxdViolations: number];

function scheduleUnfairness(result: GeneratedSchedule, limits: MxdLimits): Unfairness {
  const spread = result.playStat.maxPlay - result.playStat.minPlay;
  const failed = result.schedule.filter((m) => m.empty && !m.rest).length;
  let violations = 0;
  for (const stat of result.playerStats) {
    const mxd = stat.typeCounts.MXD;
    if (limits.max !== null && mxd > limits.max) violations += mxd - limits.max;
    if (limits.min !== null && mxd < limits.min) violations += limits.min - mxd;
  }
  return [spread, failed, violations];
}

function isFairer(a: Unfairness, b: Unfairness): boolean {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

function needsRetry(score: Unfairness): boolean {
  return score[0] >= 2 || score[2] > 0;
}

export function generateSchedule(input: ScheduleInput, seed: number): GeneratedSchedule {
  if (input.mode === "manual") return generateManualSchedule(input);
  const generate = input.mode === "team" ? generateTeamSchedule : generateFreeSchedule;
  const limits = effectiveMxdLimits(input.types, input.mxdMin, input.mxdMax);

  let best = generate(input, seed);
  let bestScore = scheduleUnfairness(best, limits);
  const consider = (candidate: GeneratedSchedule) => {
    const score = scheduleUnfairness(candidate, limits);
    if (isFairer(score, bestScore)) {
      best = candidate;
      bestScore = score;
    }
  };

  // 1단계: 다른 시드로 다시 생성
  for (let attempt = 1; attempt < RAW_RETRY_ATTEMPTS && needsRetry(bestScore); attempt += 1) {
    consider(generate(input, seed + attempt * FAIRNESS_RETRY_SEED_STEP));
  }
  // 2단계: 선수 교체 보정 (경기 수를 맞추고 혼복 범위를 최대한 지킴)
  for (let attempt = 0; attempt < REPAIR_RETRY_ATTEMPTS && needsRetry(bestScore); attempt += 1) {
    const base =
      attempt === 0
        ? best
        : generate(input, seed + (RAW_RETRY_ATTEMPTS + attempt) * FAIRNESS_RETRY_SEED_STEP);
    consider(rebalanceGeneratedSchedule(base, input.types, limits));
  }
  return best;
}

export function validateInput(input: ScheduleInput): string | null {
  if (input.mode === "manual") return validateManualInput(input);
  if (input.mode === "team") return validateTeamInput(input);

  const { maleCount, femaleCount, courtCount, startTime, endTime, matchMinutes, types } = input;
  if (maleCount < 0 || femaleCount < 0) return "인원 수는 0 이상이어야 합니다.";
  if (courtCount < 1) return "코트 수는 1 이상이어야 합니다.";
  if (toMinute(endTime) <= toMinute(startTime)) return "종료시간은 시작시간보다 늦어야 합니다.";
  if (matchMinutes < 10) return "경기시간은 최소 10분이어야 합니다.";
  if (types.length === 0) return "최소 1개 경기 유형을 선택해주세요.";
  if (types.includes("MD") && maleCount < 4) return "남자복식을 위해 남성 4명 이상이 필요합니다.";
  if (types.includes("WD") && femaleCount < 4) return "여자복식을 위해 여성 4명 이상이 필요합니다.";
  if (types.includes("MXD") && (maleCount < 2 || femaleCount < 2))
    return "혼합복식을 위해 남성/여성 각 2명 이상이 필요합니다.";
  return null;
}

export { parseTypeLabel };

export function isCurrentSlot(timeLabel: string, matchMinutes: number): boolean {
  const now = new Date();
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  const slotStart = toMinute(timeLabel);
  const slotEnd = slotStart + matchMinutes;
  return nowMinute >= slotStart && nowMinute < slotEnd;
}

export function matchToText(match: ScheduleMatch): string {
  if (match.empty) return match.rest ? "휴식" : "배정 실패";
  if (match.pending) return "선수 배정";
  if (!match.teamA || !match.teamB || !match.type) return "선수 배정";

  const label = (name?: string) => name?.trim() || "—";
  const a1 = label(match.teamA[0]);
  const a2 = label(match.teamA[1]);
  const b1 = label(match.teamB[0]);
  const b2 = label(match.teamB[1]);

  if ([a1, a2, b1, b2].every((name) => name === "—")) return "선수 배정";

  return `${a1} ${a2} VS ${b1} ${b2} (${parseTypeLabel(match.type)})`;
}

export function formatMatchText(match: ScheduleMatch, teamInfo?: TeamScheduleInfo): string {
  if (teamInfo) return formatTeamMatchText(match, teamInfo);
  return matchToText(match);
}
