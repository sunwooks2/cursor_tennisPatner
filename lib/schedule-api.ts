import { withRetry } from "@/lib/with-retry";

export interface PersistedManualSchedule {
  mode: "manual";
  manualLayout: "free" | "team";
  schedule: Array<{
    time: string;
    court: number;
    empty?: boolean;
    rest?: boolean;
    pending?: boolean;
    type?: string;
    teamA?: [string, string];
    teamB?: [string, string];
  }>;
  /** 시간대 순서 변경 (없으면 생성된 순서) */
  slotOrder?: number[] | null;
  /** 놀리는 칭호 끄기 (없으면 켜짐) */
  hideTeaseTitles?: boolean;
  /** 대진 이름 (없으면 정한 적 없음, 빈 문자열이면 지움) */
  title?: string;
}

/**
 * 자동 대진은 시드로 다시 만들 수 있어 시간대 순서와 칭호 설정만 저장.
 * 선수를 바꾼 자동 대진은 PersistedManualSchedule로 저장됨
 */
export interface PersistedAutoSchedule {
  mode: "auto";
  slotOrder: number[] | null;
  hideTeaseTitles?: boolean;
  /** 대진 이름 (없으면 정한 적 없음, 빈 문자열이면 지움) */
  title?: string;
}

export type PersistedSchedulePayload = PersistedManualSchedule | PersistedAutoSchedule;

export async function fetchEventSchedule(eventId: string): Promise<PersistedSchedulePayload | null> {
  const res = await fetch(`/api/schedule?eid=${encodeURIComponent(eventId)}`);
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error ?? "대진표를 불러오지 못했습니다.");
  }
  return data.schedule ?? null;
}

export async function saveEventSchedule(
  eventId: string,
  payload: PersistedSchedulePayload
): Promise<void> {
  const res = await fetch("/api/schedule", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ eid: eventId, schedule: payload }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error ?? "대진표 저장에 실패했습니다.");
  }
}

let manualSaveQueue: Promise<unknown> = Promise.resolve();

/**
 * 저장 직전에 최신 대진표를 받아 바뀐 부분만 반영해 저장 (다른 사람이 배정한 내용을 덮어쓰지 않도록).
 * - 서버에 저장된 대진표가 없으면 fallback을 기준으로 저장
 * - 최신 대진표를 못 받으면 저장하지 않고 에러
 * - 같은 화면에서 연달아 저장하면 순서대로 처리
 */
export function updateManualSchedule(
  eventId: string,
  fallback: PersistedManualSchedule,
  update: (latest: PersistedManualSchedule) => PersistedManualSchedule
): Promise<PersistedManualSchedule> {
  const run = async () => {
    const latest = await withRetry(() => fetchEventSchedule(eventId));
    const next = update(latest?.mode === "manual" ? latest : fallback);
    await saveEventSchedule(eventId, next);
    return next;
  };
  const result = manualSaveQueue.then(run, run);
  manualSaveQueue = result.catch(() => {});
  return result;
}
