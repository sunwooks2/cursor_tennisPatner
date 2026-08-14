import type { MatchType, ScheduleMatch } from "./types";

export type RandFn = () => number;

export function makeRng(seed: number): RandFn {
  let t = seed + 0x6d2b79f5;
  return function rand() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function toMinute(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function toClock(minute: number): string {
  const h = Math.floor(minute / 60)
    .toString()
    .padStart(2, "0");
  const m = (minute % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

export function makeTimeSlots(startTime: string, endTime: string, matchMinutes: number): string[] {
  const start = toMinute(startTime);
  const end = toMinute(endTime);
  const slots: string[] = [];
  for (let cur = start; cur + matchMinutes <= end; cur += matchMinutes) {
    slots.push(toClock(cur));
  }
  return slots;
}

export function buildPlayers(prefix: string, count: number, names: string[] = []): string[] {
  return Array.from({ length: count }, (_, idx) => {
    const custom = names[idx]?.trim();
    return custom || `${prefix}${idx + 1}`;
  });
}

export function shuffledCopy<T>(list: T[], rand: RandFn): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join("|");
}

export function parseTypeLabel(type: MatchType): string {
  if (type === "MD") return "남복";
  if (type === "WD") return "여복";
  return "혼복";
}

export function incrementNestedCount(
  map: Map<string, Map<string, number>>,
  from: string,
  to: string
): void {
  if (!map.has(from)) map.set(from, new Map());
  const inner = map.get(from)!;
  inner.set(to, (inner.get(to) || 0) + 1);
}

/** 같은 타임(코트 2개 이상)에 이미 배정된 선수 */
export type SlotBusyPlayers = Set<string>;

export function createSlotBusy(): SlotBusyPlayers {
  return new Set();
}

export function isMatchSlotAvailable(players: string[], slotBusy: ReadonlySet<string>): boolean {
  return !players.some((p) => slotBusy.has(p));
}

export function occupySlotPlayers(slotBusy: SlotBusyPlayers, players: string[]): void {
  for (const p of players) slotBusy.add(p);
}

export function excludeBusyPlayers(players: string[], slotBusy: ReadonlySet<string>): string[] {
  if (slotBusy.size === 0) return players;
  return players.filter((p) => !slotBusy.has(p));
}

export type TypeCountRecord = Record<MatchType, number>;

export function emptyTypeCounts(): TypeCountRecord {
  return { MD: 0, WD: 0, MXD: 0 };
}

/** 페어 반복(×5)보다 낮게 유지 */
export const TYPE_BALANCE_PENALTY_WEIGHT = 4;

/** 슬롯당 유형별 랜덤 후보 생성 횟수 */
export const SCHEDULE_CANDIDATE_ATTEMPTS = 60;

/** 코트별 유형 고정 선호(페어×5, 유형균형×4보다 낮음) */
export const COURT_TYPE_PENALTY_WEIGHT = 3;

/** 남복·여복·혼복 전부 선택 시 인당 혼복 = 예상 경기수의 절반 + 1 */
export const MXD_PER_PLAYER_EXTRA = 1;

/** 인당 혼복 횟수 균등 패널티 가중치 */
export const MXD_EQUALITY_PENALTY_WEIGHT = 25000;

/** 목표 혼복 경기 수 미달 시 남복/여복 후보 패널티 */
export const MXD_SHARE_MISS_PENALTY = 400000;

export function hasAllMatchTypes(types: readonly MatchType[]): boolean {
  return types.includes("MD") && types.includes("WD") && types.includes("MXD");
}

/**
 * 인당 총 경기 수를 맞춘 채, 인당 혼복을 목표(절반+1)에 가장 가깝게.
 * 남6·여6·24경기면 혼복 5는 남복/여복 슬롯이 4로 안 나누어져 불가능 → 혼복 6.
 */
export function targetEqualMxdMatches(
  maleCount: number,
  femaleCount: number,
  totalMatches: number
): number {
  if (totalMatches <= 0 || maleCount <= 0 || femaleCount <= 0) return 0;

  const playerCount = maleCount + femaleCount;
  const expectedPlay = (totalMatches * 4) / playerCount;
  const desiredPerPlayer = Math.floor(expectedPlay / 2) + MXD_PER_PLAYER_EXTRA;
  const playIsInteger = Number.isInteger(expectedPlay);

  let bestX = 0;
  let bestDist = Number.POSITIVE_INFINITY;

  for (let mxdMatches = 0; mxdMatches <= totalMatches; mxdMatches += 1) {
    const maleMxdSlots = mxdMatches * 2;
    const femaleMxdSlots = mxdMatches * 2;
    if (maleMxdSlots % maleCount !== 0 || femaleMxdSlots % femaleCount !== 0) continue;

    const mxdPerMale = maleMxdSlots / maleCount;
    const mxdPerFemale = femaleMxdSlots / femaleCount;
    if (mxdPerMale !== mxdPerFemale) continue;

    if (playIsInteger) {
      const restMale = maleCount * expectedPlay - maleMxdSlots;
      const restFemale = femaleCount * expectedPlay - femaleMxdSlots;
      if (restMale < 0 || restFemale < 0) continue;
      if (restMale % 4 !== 0 || restFemale % 4 !== 0) continue;
      if (restMale / 4 + restFemale / 4 !== totalMatches - mxdMatches) continue;
    }

    const dist = Math.abs(mxdPerMale - desiredPerPlayer);
    if (dist < bestDist || (dist === bestDist && mxdMatches > bestX)) {
      bestDist = dist;
      bestX = mxdMatches;
    }
  }

  return bestX;
}

/** 여유 코트 시간이 있을 때 인당 상한: 혼복 3 + 동성복식 4 */
export const MXD_CAP_PER_PLAYER = 3;
export const GENDER_CAP_PER_PLAYER = 4;

export type TypeQuotaRecord = TypeCountRecord;

export function shouldCapPlayWithRest(
  maleCount: number,
  femaleCount: number,
  totalMatches: number,
  types: readonly MatchType[]
): boolean {
  if (!hasAllMatchTypes(types) || maleCount <= 0 || femaleCount <= 0 || totalMatches <= 0) {
    return false;
  }
  const quotas = targetTypeQuotas(maleCount, femaleCount, totalMatches);
  return quotaTotal(quotas) < totalMatches;
}

/**
 * 인당 혼복 3·동성복식 4를 채울 경기 수.
 * 남6·여6이면 혼복 9 + 남복 6 + 여복 6 = 21경기.
 */
export function targetTypeQuotas(
  maleCount: number,
  femaleCount: number,
  totalMatches: number
): TypeQuotaRecord {
  const mxd = Math.min(
    totalMatches,
    Math.floor((MXD_CAP_PER_PLAYER * maleCount) / 2),
    Math.floor((MXD_CAP_PER_PLAYER * femaleCount) / 2)
  );
  const maxFilled = Math.min(
    totalMatches,
    Math.floor(((maleCount + femaleCount) * (MXD_CAP_PER_PLAYER + GENDER_CAP_PER_PLAYER)) / 4)
  );
  const rest = Math.max(0, maxFilled - mxd);
  let md = Math.min(rest, Math.floor((maleCount * GENDER_CAP_PER_PLAYER) / 4));
  let wd = Math.min(rest - md, Math.floor((femaleCount * GENDER_CAP_PER_PLAYER) / 4));
  let leftover = rest - md - wd;
  while (leftover > 0) {
    if (md <= wd) md += 1;
    else wd += 1;
    leftover -= 1;
  }
  return { MD: md, WD: wd, MXD: mxd };
}

export function quotaTotal(quotas: TypeQuotaRecord): number {
  return quotas.MD + quotas.WD + quotas.MXD;
}

/**
 * 코트별 선호 유형 배정.
 * - 남복·여복·혼복 전부: 코트의 절반 이상을 혼복으로
 * - 그 외 코트 수 >= 유형 수: 유형 순서대로 1코트씩, 남는 코트는 마지막 유형
 * - 코트 수 < 유형 수: 앞 코트부터 유형 순서대로 1:1
 */
export function buildCourtPreferredTypes(
  courtCount: number,
  types: readonly MatchType[]
): MatchType[] {
  if (courtCount <= 0 || types.length === 0) return [];

  if (hasAllMatchTypes(types) && courtCount >= 2) {
    const mxdCourts = Math.max(Math.ceil(courtCount / 2), courtCount - 2);
    const rest = courtCount - mxdCourts;
    const mdCourts = Math.ceil(rest / 2);
    const wdCourts = rest - mdCourts;
    const preferences: MatchType[] = [];
    for (let i = 0; i < mdCourts; i += 1) preferences.push("MD");
    for (let i = 0; i < wdCourts; i += 1) preferences.push("WD");
    while (preferences.length < courtCount) preferences.push("MXD");
    return preferences;
  }

  const preferences: MatchType[] = [];
  for (let i = 0; i < types.length && preferences.length < courtCount; i += 1) {
    preferences.push(types[i]);
  }
  const overflowType = types[types.length - 1];
  while (preferences.length < courtCount) {
    preferences.push(overflowType);
  }
  return preferences;
}

export function shouldPinCourtTypes(courtCount: number, typeCount: number): boolean {
  return courtCount >= 2 && typeCount >= 2;
}

export function computeCourtTypePenalty(
  matchType: MatchType,
  preferredCourtType: MatchType | undefined
): number {
  if (!preferredCourtType || matchType === preferredCourtType) return 0;
  return 1;
}

/** 코트 선호 유형을 먼저 시도하도록 유형 순서 구성 */
export function orderTypesForCourt(
  types: readonly MatchType[],
  preferredType: MatchType | undefined,
  rand: RandFn
): MatchType[] {
  if (!preferredType) return shuffledCopy([...types], rand);
  const rest = shuffledCopy(
    types.filter((type) => type !== preferredType),
    rand
  );
  return [preferredType, ...rest];
}

function courtTypeMatchScore(match: ScheduleMatch, preferredType: MatchType): number {
  if (match.empty || !match.type) return 0;
  return match.type === preferredType ? 1 : 0;
}

/** 같은 시간대 경기들의 코트 번호를 재배치해 선호 유형과 최대한 맞춤 */
export function optimizeCourtAssignmentsPerSlot(
  schedule: ScheduleMatch[],
  courtCount: number,
  courtPreferredTypes: readonly MatchType[]
): void {
  if (courtPreferredTypes.length === 0 || courtCount < 2) return;

  const byTime = new Map<string, ScheduleMatch[]>();
  for (const match of schedule) {
    const bucket = byTime.get(match.time);
    if (bucket) bucket.push(match);
    else byTime.set(match.time, [match]);
  }

  for (const slotMatches of byTime.values()) {
    if (slotMatches.length <= 1) continue;

    const n = slotMatches.length;
    const indices = Array.from({ length: n }, (_, i) => i);
    let bestScore = -1;
    let bestOrder = indices;

    function search(order: number[], depth: number): void {
      if (depth === n) {
        let score = 0;
        for (let court = 0; court < n; court += 1) {
          score += courtTypeMatchScore(
            slotMatches[order[court]],
            courtPreferredTypes[court] ?? courtPreferredTypes[courtPreferredTypes.length - 1]
          );
        }
        if (score > bestScore) {
          bestScore = score;
          bestOrder = [...order];
        }
        return;
      }
      for (let i = depth; i < n; i += 1) {
        [order[depth], order[i]] = [order[i], order[depth]];
        search(order, depth + 1);
        [order[depth], order[i]] = [order[i], order[depth]];
      }
    }

    search(indices, 0);

    const reassigned = bestOrder.map((matchIdx, courtIdx) => ({
      match: slotMatches[matchIdx],
      court: courtIdx + 1,
    }));
    for (const { match, court } of reassigned) {
      match.court = court;
    }
  }
}

function typesForPlayer(player: string, males: readonly string[], activeTypes: readonly MatchType[]): MatchType[] {
  const isMale = males.includes(player);
  return activeTypes.filter((type) => {
    if (type === "MD") return isMale;
    if (type === "WD") return !isMale;
    return true;
  });
}

/**
 * 선수별 유형 편중 패널티.
 * - 남복·여복·혼복 전부: 혼복이 동성복식보다 적지 않게 (혼복이 더 많은 것은 허용)
 * - 그 외: 편중 악화(delta)를 강하게 징벌, 3:1 이상(newSpread >= 2) 추가 징벌
 */
export function computeTypeBalancePenalty(
  players: string[],
  matchType: MatchType,
  typeCountByPlayer: ReadonlyMap<string, TypeCountRecord>,
  activeTypes: readonly MatchType[],
  males: readonly string[]
): number {
  let penalty = 0;
  const preferMxd = hasAllMatchTypes(activeTypes);

  for (const player of players) {
    const playerTypes = typesForPlayer(player, males, activeTypes);
    if (playerTypes.length < 2) continue;

    const counts = typeCountByPlayer.get(player) ?? emptyTypeCounts();
    const projected = { ...counts, [matchType]: counts[matchType] + 1 };

    if (preferMxd) {
      const isMale = males.includes(player);
      const genderType: MatchType = isMale ? "MD" : "WD";
      const genderCount = projected[genderType];
      const mxdCount = projected.MXD;
      if (genderCount > mxdCount) {
        penalty += (genderCount - mxdCount) * 6;
      }
      continue;
    }

    const oldValues = playerTypes.map((type) => counts[type]);
    const oldSpread = Math.max(...oldValues) - Math.min(...oldValues);
    const newValues = playerTypes.map((type) => projected[type]);
    const newSpread = Math.max(...newValues) - Math.min(...newValues);
    const worsening = Math.max(0, newSpread - oldSpread);
    penalty += worsening * 4 + newSpread + (newSpread >= 2 ? newSpread * 3 : 0);
  }
  return penalty;
}

function mxdSpread(players: readonly string[], counts: (player: string) => number): number {
  if (players.length === 0) return 0;
  const values = players.map(counts);
  return Math.max(...values) - Math.min(...values);
}

/** 성별 안에서 인당 혼복 횟수 편차 패널티 */
export function computeMxdEqualityPenalty(
  assignedPlayers: readonly string[],
  matchType: MatchType,
  typeCountByPlayer: ReadonlyMap<string, TypeCountRecord>,
  males: readonly string[],
  females: readonly string[],
  activeTypes: readonly MatchType[]
): number {
  if (!hasAllMatchTypes(activeTypes) || matchType !== "MXD") return 0;

  const assigned = new Set(assignedPlayers);
  const countOf = (player: string) =>
    (typeCountByPlayer.get(player)?.MXD ?? 0) + (assigned.has(player) ? 1 : 0);

  return mxdSpread(males, countOf) + mxdSpread(females, countOf);
}

/** 목표 혼복 경기 수에 못 미치면 남복/여복을 징벌 */
export function computeMxdSharePenalty(
  matchType: MatchType,
  typeCountByPlayer: ReadonlyMap<string, TypeCountRecord>,
  activeTypes: readonly MatchType[],
  mxdMatchTarget: number
): number {
  if (!hasAllMatchTypes(activeTypes) || mxdMatchTarget <= 0) return 0;

  let mxdPlayerMatches = 0;
  for (const counts of typeCountByPlayer.values()) {
    mxdPlayerMatches += counts.MXD;
  }
  const currentMxd = mxdPlayerMatches / 4;

  if (matchType === "MXD" && currentMxd >= mxdMatchTarget) {
    return MXD_SHARE_MISS_PENALTY;
  }
  if (matchType !== "MXD" && currentMxd < mxdMatchTarget) {
    return MXD_SHARE_MISS_PENALTY;
  }
  return 0;
}

/** 혼복은 혼복 횟수가 적은 선수부터 뽑도록 정렬 */
export function orderPlayersForType(
  pool: string[],
  matchType: MatchType,
  typeCountByPlayer: ReadonlyMap<string, TypeCountRecord>,
  rand: RandFn
): string[] {
  const shuffled = shuffledCopy(pool, rand);
  if (matchType !== "MXD") return shuffled;
  return shuffled.sort(
    (a, b) => (typeCountByPlayer.get(a)?.MXD ?? 0) - (typeCountByPlayer.get(b)?.MXD ?? 0)
  );
}
