import {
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
  SCHEDULE_CANDIDATE_ATTEMPTS,
  shouldPinCourtTypes,
  shuffledCopy,
  shouldCapPlayWithRest,
  targetEqualMxdMatches,
  targetTypeCounts,
  targetTypeQuotas,
  quotaTotal,
  MXD_EQUALITY_PENALTY_WEIGHT,
  TYPE_BALANCE_PENALTY_WEIGHT,
  type RandFn,
  type TypeCountRecord,
} from "./schedule-common";
import { typesNeedFemale, typesNeedMale } from "./match-type-gender";
import { buildTeamPlayers } from "./team-stats";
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

function pickDistinct(pool: string[], count: number): string[] | null {
  if (pool.length < count) return null;
  const picked: string[] = [];
  for (const name of pool) {
    if (picked.includes(name)) continue;
    picked.push(name);
    if (picked.length === count) return picked;
  }
  return null;
}

function makeTeamMatch(
  type: MatchType,
  teamAMales: string[],
  teamAFemales: string[],
  teamBMales: string[],
  teamBFemales: string[],
  state: ScheduleState,
  rand: RandFn,
  slotBusy: ReadonlySet<string>,
  activeTypes: readonly MatchType[],
  allMales: readonly string[],
  allFemales: readonly string[],
  typeTargets: TypeCountRecord,
  mxdMax: number | null,
  preferredCourtType?: MatchType
): MatchCandidate | null {
  let teamA: [string, string];
  let teamB: [string, string];

  if (type === "MD") {
    const aMales = pickDistinct(shuffledCopy(excludeBusyPlayers(teamAMales, slotBusy), rand), 2);
    const bMales = pickDistinct(shuffledCopy(excludeBusyPlayers(teamBMales, slotBusy), rand), 2);
    if (!aMales || !bMales) return null;
    teamA = [aMales[0], aMales[1]];
    teamB = [bMales[0], bMales[1]];
  } else if (type === "WD") {
    const aFemales = pickDistinct(shuffledCopy(excludeBusyPlayers(teamAFemales, slotBusy), rand), 2);
    const bFemales = pickDistinct(shuffledCopy(excludeBusyPlayers(teamBFemales, slotBusy), rand), 2);
    if (!aFemales || !bFemales) return null;
    teamA = [aFemales[0], aFemales[1]];
    teamB = [bFemales[0], bFemales[1]];
  } else {
    const aMales = orderPlayersForType(
      excludeBusyPlayers(teamAMales, slotBusy),
      type,
      state.typeCountByPlayer,
      rand,
      mxdMax
    );
    const aFemales = orderPlayersForType(
      excludeBusyPlayers(teamAFemales, slotBusy),
      type,
      state.typeCountByPlayer,
      rand,
      mxdMax
    );
    const bMales = orderPlayersForType(
      excludeBusyPlayers(teamBMales, slotBusy),
      type,
      state.typeCountByPlayer,
      rand,
      mxdMax
    );
    const bFemales = orderPlayersForType(
      excludeBusyPlayers(teamBFemales, slotBusy),
      type,
      state.typeCountByPlayer,
      rand,
      mxdMax
    );
    if (!aMales[0] || !aFemales[0] || !bMales[0] || !bFemales[0]) return null;
    teamA = [aMales[0], aFemales[0]];
    teamB = [bMales[0], bFemales[0]];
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
    allMales
  );
  const mxdEqualityPenalty = computeMxdEqualityPenalty(
    players,
    type,
    state.typeCountByPlayer,
    allMales,
    allFemales,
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

export function validateTeamInput(input: ScheduleInput): string | null {
  const { teamA, teamB, courtCount, startTime, endTime, matchMinutes, types } = input;
  if (!teamA.name.trim() || !teamB.name.trim()) return "팀 이름을 입력해주세요.";
  if (teamA.name.trim().length > 20 || teamB.name.trim().length > 20) return "팀 이름은 20자 이하여야 합니다.";
  if (teamA.maleCount < 0 || teamA.femaleCount < 0 || teamB.maleCount < 0 || teamB.femaleCount < 0) {
    return "인원 수는 0 이상이어야 합니다.";
  }
  const totalA = teamA.maleCount + teamA.femaleCount;
  const totalB = teamB.maleCount + teamB.femaleCount;
  if (totalA < 1 || totalB < 1) return "각 팀에 최소 1명 이상 필요합니다.";
  if (courtCount < 1) return "코트 수는 1 이상이어야 합니다.";
  if (toMinute(endTime) <= toMinute(startTime)) return "종료시간은 시작시간보다 늦어야 합니다.";
  if (matchMinutes < 10) return "경기시간은 최소 10분이어야 합니다.";
  if (types.length === 0) return "최소 1개 경기 유형을 선택해주세요.";
  if (types.includes("MD") && (teamA.maleCount < 2 || teamB.maleCount < 2)) {
    return "남자복식은 팀당 남성 2명 이상이 필요합니다.";
  }
  if (types.includes("WD") && (teamA.femaleCount < 2 || teamB.femaleCount < 2)) {
    return "여자복식은 팀당 여성 2명 이상이 필요합니다.";
  }
  if (
    types.includes("MXD") &&
    (teamA.maleCount < 2 ||
      teamA.femaleCount < 2 ||
      teamB.maleCount < 2 ||
      teamB.femaleCount < 2)
  ) {
    return "혼합복식은 팀당 남·여 각 2명 이상이 필요합니다.";
  }
  return null;
}

function toMinute(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function generateTeamSchedule(input: ScheduleInput, seed: number): GeneratedSchedule {
  const rand = makeRng(seed);
  const teamAMales = typesNeedMale(input.types)
    ? buildTeamPlayers(input.teamA.name, "남", input.teamA.maleCount, input.teamA.maleNames)
    : [];
  const teamAFemales = typesNeedFemale(input.types)
    ? buildTeamPlayers(input.teamA.name, "여", input.teamA.femaleCount, input.teamA.femaleNames)
    : [];
  const teamBMales = typesNeedMale(input.types)
    ? buildTeamPlayers(input.teamB.name, "남", input.teamB.maleCount, input.teamB.maleNames)
    : [];
  const teamBFemales = typesNeedFemale(input.types)
    ? buildTeamPlayers(input.teamB.name, "여", input.teamB.femaleCount, input.teamB.femaleNames)
    : [];
  const slots = makeTimeSlots(input.startTime, input.endTime, input.matchMinutes);
  const totalMatches = slots.length * input.courtCount;

  const allPlayers = [...teamAMales, ...teamAFemales, ...teamBMales, ...teamBFemales];
  const allMales = [...teamAMales, ...teamBMales];
  const allFemales = [...teamAFemales, ...teamBFemales];
  const state: ScheduleState = {
    playCount: new Map(),
    partnerCount: new Map(),
    oppCount: new Map(),
    typeCountByPlayer: new Map(),
    matchSet: new Set(),
  };
  allPlayers.forEach((p) => {
    state.playCount.set(p, 0);
    state.typeCountByPlayer.set(p, emptyTypeCounts());
  });

  const schedule: ScheduleMatch[] = [];
  const enforceSlotUnique = input.courtCount >= 2;
  const mxdLimits = effectiveMxdLimits(input.types, input.mxdMin, input.mxdMax);
  const capQuotas = shouldCapPlayWithRest(
    allMales.length,
    allFemales.length,
    totalMatches,
    input.types
  )
    ? targetTypeQuotas(allMales.length, allFemales.length, totalMatches, mxdLimits)
    : null;
  const typeTargets =
    capQuotas ??
    targetTypeCounts(
      allMales.length,
      allFemales.length,
      totalMatches,
      targetEqualMxdMatches(
        allMales.length,
        allFemales.length,
        totalMatches,
        mxdLimits
      )
    );
  const mxdHardMax = effectiveMxdHardMax(
    allMales.length,
    allFemales.length,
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
          const match = makeTeamMatch(
            type,
            teamAMales,
            teamAFemales,
            teamBMales,
            teamBFemales,
            state,
            rand,
            slotBusyForMatch,
            input.types,
            allMales,
            allFemales,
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

  const playerStats: PlayerStat[] = allPlayers.map((player) => ({
    player,
    totalMatches: state.playCount.get(player) || 0,
    typeCounts: state.typeCountByPlayer.get(player) || emptyTypeCounts(),
    partners: Object.fromEntries([...(partnerByPlayer.get(player) || new Map())]),
    opponents: Object.fromEntries([...(opponentByPlayer.get(player) || new Map())]),
  }));

  const teamAPlayers = new Set([...teamAMales, ...teamAFemales]);
  const teamBPlayers = new Set([...teamBMales, ...teamBFemales]);
  let teamATotalMatches = 0;
  let teamBTotalMatches = 0;
  for (const [player, count] of state.playCount) {
    if (teamAPlayers.has(player)) teamATotalMatches += count;
    if (teamBPlayers.has(player)) teamBTotalMatches += count;
  }

  const teamInfo: TeamScheduleInfo = {
    teamAName: input.teamA.name.trim(),
    teamBName: input.teamB.name.trim(),
    teamAMales,
    teamAFemales,
    teamBMales,
    teamBFemales,
    teamATotalMatches,
    teamBTotalMatches,
  };

  return {
    mode: "team",
    slots,
    totalMatches,
    schedule,
    males: [...teamAMales, ...teamBMales],
    females: [...teamAFemales, ...teamBFemales],
    playStat: { minPlay, maxPlay },
    playerStats,
    teamInfo,
  };
}
