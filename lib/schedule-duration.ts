import { toClock, toMinute } from "./schedule-common";

export const MIN_DURATION_HOURS = 2;
export const DURATION_STEP_HOURS = 0.5;
/** 종료시간은 같은 날이어야 함 */
const LAST_MINUTE = 24 * 60 - 1;

/** 시작~종료 시간. 종료가 시작보다 빠르거나 비어 있으면 null */
export function getDurationHours(startTime: string, endTime: string): number | null {
  if (!startTime || !endTime) return null;
  const hours = (toMinute(endTime) - toMinute(startTime)) / 60;
  return hours > 0 ? hours : null;
}

/** 시작시간에서 hours만큼 뒤. 자정을 넘으면 넘지 않을 때까지 30분씩 줄임 */
export function endTimeFor(startTime: string, hours: number): string {
  const start = toMinute(startTime);
  let end = start + Math.round(hours * 60);
  while (end > LAST_MINUTE && end - DURATION_STEP_HOURS * 60 > start) end -= DURATION_STEP_HOURS * 60;
  return toClock(Math.min(end, LAST_MINUTE));
}

export function fitsInDay(startTime: string, hours: number): boolean {
  return toMinute(startTime) + hours * 60 <= LAST_MINUTE;
}
