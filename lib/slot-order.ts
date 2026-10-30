import { makeMatchKey, parseMatchKey, type MatchScores } from "@/lib/match-scores";
import type { GeneratedSchedule } from "@/lib/types";

/**
 * 시간대 순서 변경. order[i] = i번째(화면) 시간대에 놓인 원래 시간대 번호.
 * 원래 대진·점수는 생성된 시간 기준으로 두고, 화면에서만 시간을 바꿔 보여줌.
 */
export type SlotOrder = number[];

export function identitySlotOrder(slotCount: number): SlotOrder {
  return Array.from({ length: slotCount }, (_, i) => i);
}

function isValidSlotOrder(order: readonly number[], slotCount: number): boolean {
  if (order.length !== slotCount) return false;
  const seen = new Set(order);
  return seen.size === slotCount && order.every((i) => Number.isInteger(i) && i >= 0 && i < slotCount);
}

export function isIdentitySlotOrder(order: readonly number[] | null): boolean {
  return !order || order.every((value, i) => value === i);
}

/** 공유 링크 `so` 값 ("2.0.1") 파싱. 순열이 아니면 null */
export function parseSlotOrder(raw: string | null): SlotOrder | null {
  if (!raw) return null;
  const order = raw.split(".").map(Number);
  return isValidSlotOrder(order, order.length) ? order : null;
}

/** 서버에 저장된 순서 값 검증. 순열이 아니면 null */
export function normalizeSlotOrderValue(value: unknown): SlotOrder | null {
  if (!Array.isArray(value)) return null;
  const order = value.map(Number);
  return isValidSlotOrder(order, order.length) ? order : null;
}

export function formatSlotOrder(order: readonly number[]): string {
  return order.join(".");
}

/** 화면 순서에서 from 위치의 시간대를 to 위치로 옮김 */
export function moveSlot(order: readonly number[], from: number, to: number): SlotOrder {
  const next = [...order];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** 대진 시간대 수에 맞는 순서만 사용 (안 맞으면 원래 순서) */
export function resolveSlotOrder(order: readonly number[] | null, slotCount: number): SlotOrder {
  return order && isValidSlotOrder(order, slotCount) ? [...order] : identitySlotOrder(slotCount);
}

function buildTimeMaps(slots: readonly string[], order: readonly number[]) {
  const toDisplay = new Map<string, string>();
  const toOriginal = new Map<string, string>();
  order.forEach((originalIndex, displayIndex) => {
    toDisplay.set(slots[originalIndex], slots[displayIndex]);
    toOriginal.set(slots[displayIndex], slots[originalIndex]);
  });
  return { toDisplay, toOriginal };
}

export interface SlotOrderView {
  generated: GeneratedSchedule;
  scores: MatchScores;
  /** 화면 시간 → 원래(저장) 시간 */
  toOriginalTime: (time: string) => string;
}

/** 원래 대진·점수를 화면 순서로 바꿔 보여줄 값 */
export function applySlotOrder(
  generated: GeneratedSchedule,
  scores: MatchScores,
  order: readonly number[] | null
): SlotOrderView {
  const resolved = resolveSlotOrder(order, generated.slots.length);
  if (isIdentitySlotOrder(resolved)) {
    return { generated, scores, toOriginalTime: (time) => time };
  }

  const { toDisplay, toOriginal } = buildTimeMaps(generated.slots, resolved);
  const slotIndex = new Map(generated.slots.map((time, i) => [time, i]));
  const schedule = generated.schedule
    .map((match) => ({ ...match, time: toDisplay.get(match.time) ?? match.time }))
    .sort(
      (a, b) =>
        (slotIndex.get(a.time) ?? 0) - (slotIndex.get(b.time) ?? 0) || a.court - b.court
    );

  const displayScores: MatchScores = {};
  for (const [key, score] of Object.entries(scores)) {
    const parsed = parseMatchKey(key);
    const time = parsed ? toDisplay.get(parsed.time) : undefined;
    displayScores[parsed && time ? makeMatchKey(time, parsed.court) : key] = score;
  }

  return {
    generated: { ...generated, schedule },
    scores: displayScores,
    toOriginalTime: (time) => toOriginal.get(time) ?? time,
  };
}
