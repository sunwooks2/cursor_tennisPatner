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

/** 남복·여복·혼복 전부 선택 시 인당 동성복식 = 예상 경기수의 절반 + 1 (나머지가 혼복) */
export const GENDER_PER_PLAYER_EXTRA = 1;

/** 인당 혼복 횟수 균등 패널티 가중치 */
export const MXD_EQUALITY_PENALTY_WEIGHT = 25000;

/** 목표 혼복 경기 수 미달 시 남복/여복 후보 패널티 */
export const MXD_SHARE_MISS_PENALTY = 400000;

export function hasAllMatchTypes(types: readonly MatchType[]): boolean {
  return types.includes("MD") && types.includes("WD") && types.includes("MXD");
}

export function normalizeMxdLimit(value: unknown): number | null {
  const num = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(num)) return null;
  return Math.max(0, Math.round(num));
}

/** 인당 혼복 수 최소/최대. null = 제한 없음 */
export interface MxdLimits {
  min: number | null;
  max: number | null;
}

export const NO_MXD_LIMITS: MxdLimits = { min: null, max: null };

/** 세 유형 전부 선택됐을 때만 인당 최소/최대 혼복 수 적용 */
export function effectiveMxdLimits(
  types: readonly MatchType[],
  mxdMin: number | null | undefined,
  mxdMax: number | null | undefined
): MxdLimits {
  if (!hasAllMatchTypes(types)) return NO_MXD_LIMITS;
  const min = mxdMin ?? null;
  const max = mxdMax ?? null;
  // 최소가 최대보다 크면 최대에 맞춤
  return { min: min !== null && max !== null ? Math.min(min, max) : min, max };
}

/**
 * 인당 총 경기 수를 맞춘 채, 인당 혼복을 목표에 가장 가깝게.
 * 목표: 동성복식이 절반+1(혼복은 그 나머지). 인당 최소/최대 혼복 수가 있으면 그 범위 안으로.
 * 남6·여6·24경기면 혼복 5는 남복/여복 슬롯이 4로 안 나누어져 불가능 → 혼복 6.
 * 남녀 인원이 다르면 인원이 적은 성별 기준으로 맞춤 (많은 성별은 성별 안에서 ±1).
 * 최소/최대 때문에 목표가 바뀌면 인당 총 경기 수 ±1을 허용하고 그 수에 최대한 가깝게.
 */
export function targetEqualMxdMatches(
  maleCount: number,
  femaleCount: number,
  totalMatches: number,
  limits: MxdLimits = NO_MXD_LIMITS
): number {
  if (totalMatches <= 0 || maleCount <= 0 || femaleCount <= 0) return 0;

  const playerCount = maleCount + femaleCount;
  const expectedPlay = (totalMatches * 4) / playerCount;
  const autoPerPlayer = expectedPlay - (Math.floor(expectedPlay / 2) + GENDER_PER_PLAYER_EXTRA);
  const { min: mxdMin, max: mxdMax } = limits;
  let desiredPerPlayer = autoPerPlayer;
  if (mxdMax !== null && desiredPerPlayer > mxdMax) desiredPerPlayer = mxdMax;
  if (mxdMin !== null && desiredPerPlayer < mxdMin) desiredPerPlayer = mxdMin;
  const limited = desiredPerPlayer !== autoPerPlayer;
  const majorityCount = Math.max(maleCount, femaleCount);
  const playIsInteger = Number.isInteger(expectedPlay);
  const minorityCount = Math.min(maleCount, femaleCount);

  /** 인당 총 경기 수가 모두 같게 나뉘는지 (예상 경기 수가 정수일 때) */
  function fitsEqualPlay(mxdSlots: number): boolean {
    const restMale = maleCount * expectedPlay - mxdSlots;
    const restFemale = femaleCount * expectedPlay - mxdSlots;
    return restMale >= 0 && restFemale >= 0 && restMale % 4 === 0 && restFemale % 4 === 0;
  }

  /** 남복/여복을 적절히 나눴을 때 인당 총 경기 수 차이를 1 이내로 만들 수 있는지 */
  function fitsNearEqualPlay(mxdMatches: number): boolean {
    const rest = totalMatches - mxdMatches;
    for (let md = 0; md <= rest; md += 1) {
      const maleSlots = mxdMatches * 2 + md * 4;
      const femaleSlots = mxdMatches * 2 + (rest - md) * 4;
      const lo = Math.min(Math.floor(maleSlots / maleCount), Math.floor(femaleSlots / femaleCount));
      const hi = Math.max(Math.ceil(maleSlots / maleCount), Math.ceil(femaleSlots / femaleCount));
      if (hi - lo <= 1) return true;
    }
    return false;
  }

  function search(
    fit: "equal" | "strict" | "near" | "any",
    limitLevel: "all" | "minority" | "none" = "all"
  ): number | null {
    let bestX: number | null = null;
    let bestDist = Number.POSITIVE_INFINITY;

    for (let mxdMatches = 0; mxdMatches <= totalMatches; mxdMatches += 1) {
      const mxdSlots = mxdMatches * 2;
      if (mxdSlots % minorityCount !== 0) continue;
      if (mxdSlots > minorityCount * expectedPlay) continue;
      if (limitLevel !== "none") {
        if (mxdMax !== null && mxdSlots / minorityCount > mxdMax) continue;
        if (mxdMin !== null && mxdSlots / minorityCount < mxdMin) continue;
        // 인원이 많은 성별도 모두 최소 횟수를 채울 수 있어야 함
        if (limitLevel === "all" && mxdMin !== null && mxdSlots < mxdMin * majorityCount) continue;
      }

      if (fit === "equal" && playIsInteger && !fitsEqualPlay(mxdSlots)) continue;
      // strict: 정수면 모두 같게, 아니면 차이 1 이내
      if (fit === "strict" && (playIsInteger ? !fitsEqualPlay(mxdSlots) : !fitsNearEqualPlay(mxdMatches))) {
        continue;
      }
      if (fit === "near" && !fitsNearEqualPlay(mxdMatches)) continue;

      const dist = Math.abs(mxdSlots / minorityCount - desiredPerPlayer);
      if (dist < bestDist || (dist === bestDist && bestX !== null && mxdMatches > bestX)) {
        bestDist = dist;
        bestX = mxdMatches;
      }
    }
    return bestX;
  }

  if (limited) {
    // 인당 총 경기 수를 비슷하게 맞추는 게 최소/최대 혼복보다 우선.
    // 범위 안에서 안 되면 인원 많은 성별의 최소를 양보하고, 그래도 안 되면 설정값에 가장 가까운 값
    return (
      search("strict") ??
      search("near") ??
      search("strict", "minority") ??
      search("near", "minority") ??
      search("strict", "none") ??
      search("near", "none") ??
      search("any") ??
      search("any", "minority") ??
      search("any", "none") ??
      0
    );
  }
  return search("equal") ?? search("any") ?? 0;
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
  const quotas = buildTypeQuotas(
    maleCount,
    femaleCount,
    totalMatches,
    MXD_CAP_PER_PLAYER,
    MXD_CAP_PER_PLAYER + GENDER_CAP_PER_PLAYER
  );
  return quotaTotal(quotas) < totalMatches;
}

/**
 * 인당 혼복 3·동성복식 4를 채울 경기 수.
 * 남6·여6이면 혼복 9 + 남복 6 + 여복 6 = 21경기.
 * 인당 혼복 수를 최소/최대 범위로 맞추고 나머지를 동성복식으로 채움 (예: 최대 1 → 혼복 1·동성 6).
 */
export function targetTypeQuotas(
  maleCount: number,
  femaleCount: number,
  totalMatches: number,
  limits: MxdLimits = NO_MXD_LIMITS
): TypeQuotaRecord {
  const perPlayerCap = MXD_CAP_PER_PLAYER + GENDER_CAP_PER_PLAYER;
  let mxdCap = MXD_CAP_PER_PLAYER;
  if (limits.max !== null) mxdCap = Math.min(mxdCap, limits.max);
  if (limits.min !== null) mxdCap = Math.min(perPlayerCap, Math.max(mxdCap, limits.min));

  // 인당 총 경기 수를 비슷하게 맞추는 게 우선: 안 맞으면 인당 경기 수를 줄이고, 그래도 안 되면 혼복 수를 양보
  const candidates: [number, number][] = [];
  for (let cap = perPlayerCap; cap >= Math.max(1, mxdCap); cap -= 1) candidates.push([mxdCap, cap]);
  for (let delta = 1; delta <= perPlayerCap; delta += 1) {
    for (const cap of [mxdCap - delta, mxdCap + delta]) {
      if (cap >= 0 && cap <= perPlayerCap) candidates.push([cap, perPlayerCap]);
    }
  }
  for (const [mxdPerPlayer, playCap] of candidates) {
    const quotas = buildTypeQuotas(maleCount, femaleCount, totalMatches, mxdPerPlayer, playCap);
    if (quotaPlaySpread(maleCount, femaleCount, quotas) <= 1) return quotas;
  }
  return buildTypeQuotas(maleCount, femaleCount, totalMatches, mxdCap, perPlayerCap);
}

function buildTypeQuotas(
  maleCount: number,
  femaleCount: number,
  totalMatches: number,
  mxdCap: number,
  perPlayerCap: number
): TypeQuotaRecord {
  const genderCap = perPlayerCap - mxdCap;
  const mxd = Math.min(
    totalMatches,
    Math.floor((mxdCap * maleCount) / 2),
    Math.floor((mxdCap * femaleCount) / 2)
  );
  const maxFilled = Math.min(
    totalMatches,
    Math.floor(((maleCount + femaleCount) * perPlayerCap) / 4)
  );
  const rest = Math.max(0, maxFilled - mxd);
  let md = Math.min(rest, Math.floor((maleCount * genderCap) / 4));
  let wd = Math.min(rest - md, Math.floor((femaleCount * genderCap) / 4));
  let leftover = rest - md - wd;
  while (leftover > 0) {
    if (md <= wd) md += 1;
    else wd += 1;
    leftover -= 1;
  }
  return { MD: md, WD: wd, MXD: mxd };
}

/** 유형별 경기 수로 나올 수 있는 최소 인당 총 경기 수 차이 */
function quotaPlaySpread(maleCount: number, femaleCount: number, quotas: TypeQuotaRecord): number {
  const maleSlots = quotas.MXD * 2 + quotas.MD * 4;
  const femaleSlots = quotas.MXD * 2 + quotas.WD * 4;
  const lo = Math.min(Math.floor(maleSlots / maleCount), Math.floor(femaleSlots / femaleCount));
  const hi = Math.max(Math.ceil(maleSlots / maleCount), Math.ceil(femaleSlots / femaleCount));
  return hi - lo;
}

/**
 * 실제 배정 시 인당 혼복 상한. 경기 수를 맞추느라 목표 혼복이 최대를 넘으면 상한도 그만큼 풀어줌.
 */
export function effectiveMxdHardMax(
  maleCount: number,
  femaleCount: number,
  mxdMatches: number,
  mxdMax: number | null
): number | null {
  if (mxdMax === null) return null;
  const minorityCount = Math.min(maleCount, femaleCount);
  if (minorityCount <= 0) return mxdMax;
  return Math.max(mxdMax, Math.ceil((mxdMatches * 2) / minorityCount));
}

export function quotaTotal(quotas: TypeQuotaRecord): number {
  return quotas.MD + quotas.WD + quotas.MXD;
}

/**
 * 코트별 선호 유형 배정.
 * - 남복·여복·혼복 전부: 코트의 절반 이상을 동성복식으로 (mxdShare가 있으면 혼복 경기 비중대로)
 * - 그 외 코트 수 >= 유형 수: 유형 순서대로 1코트씩, 남는 코트는 마지막 유형
 * - 코트 수 < 유형 수: 앞 코트부터 유형 순서대로 1:1
 */
export function buildCourtPreferredTypes(
  courtCount: number,
  types: readonly MatchType[],
  mxdShare: number | null = null
): MatchType[] {
  if (courtCount <= 0 || types.length === 0) return [];

  if (hasAllMatchTypes(types) && courtCount >= 2) {
    const mxdCourts =
      mxdShare === null
        ? Math.min(Math.floor(courtCount / 2), 2)
        : Math.round(courtCount * mxdShare);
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
 * - 남복·여복·혼복 전부(자동): 혼복이 동성복식보다 많지 않게 (동성복식이 더 많은 것은 허용)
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
      if (mxdCount > genderCount) {
        penalty += (mxdCount - genderCount) * 6;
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

/**
 * 혼복 경기 수를 정한 뒤 남은 경기를 남복/여복으로 나눔.
 * 남녀 인원이 달라도 남자 인당·여자 인당 경기 수가 가장 비슷해지도록.
 */
export function targetTypeCounts(
  maleCount: number,
  femaleCount: number,
  totalMatches: number,
  mxdMatches: number
): TypeQuotaRecord {
  const rest = Math.max(0, totalMatches - mxdMatches);
  if (maleCount <= 0 || femaleCount <= 0) return { MD: 0, WD: 0, MXD: mxdMatches };

  let bestMd = Math.ceil(rest / 2);
  let bestGap = Number.POSITIVE_INFINITY;
  for (let md = 0; md <= rest; md += 1) {
    const malePlay = (mxdMatches * 2 + md * 4) / maleCount;
    const femalePlay = (mxdMatches * 2 + (rest - md) * 4) / femaleCount;
    const gap = Math.abs(malePlay - femalePlay);
    if (gap < bestGap) {
      bestGap = gap;
      bestMd = md;
    }
  }
  return { MD: bestMd, WD: rest - bestMd, MXD: mxdMatches };
}

/** 목표 혼복 수에 못 미치면 남복/여복을, 유형별 목표 경기 수를 넘기면 그 유형을 징벌 */
export function computeMxdSharePenalty(
  matchType: MatchType,
  typeCountByPlayer: ReadonlyMap<string, TypeCountRecord>,
  activeTypes: readonly MatchType[],
  typeTargets: TypeQuotaRecord
): number {
  if (!hasAllMatchTypes(activeTypes) || typeTargets.MXD <= 0) return 0;

  const committed = emptyTypeCounts();
  for (const counts of typeCountByPlayer.values()) {
    committed.MD += counts.MD;
    committed.WD += counts.WD;
    committed.MXD += counts.MXD;
  }
  const current = matchType === "MXD" ? committed.MXD / 4 : committed[matchType] / 4;

  if (current >= typeTargets[matchType]) return MXD_SHARE_MISS_PENALTY;
  if (matchType !== "MXD" && committed.MXD / 4 < typeTargets.MXD) {
    return MXD_SHARE_MISS_PENALTY;
  }
  return 0;
}

/** 혼복은 혼복 횟수가 적은 선수부터 뽑도록 정렬하고, 인당 최대 혼복 수에 도달한 선수는 제외 */
export function orderPlayersForType(
  pool: string[],
  matchType: MatchType,
  typeCountByPlayer: ReadonlyMap<string, TypeCountRecord>,
  rand: RandFn,
  mxdMax: number | null = null
): string[] {
  const shuffled = shuffledCopy(pool, rand);
  if (matchType !== "MXD") return shuffled;
  const eligible =
    mxdMax === null
      ? shuffled
      : shuffled.filter((p) => (typeCountByPlayer.get(p)?.MXD ?? 0) < mxdMax);
  return eligible.sort(
    (a, b) => (typeCountByPlayer.get(a)?.MXD ?? 0) - (typeCountByPlayer.get(b)?.MXD ?? 0)
  );
}
