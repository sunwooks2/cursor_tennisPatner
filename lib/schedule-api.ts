export interface PersistedManualSchedule {
  mode: "manual";
  manualLayout: "free" | "team";
  schedule: Array<{
    time: string;
    court: number;
    empty?: boolean;
    pending?: boolean;
    type?: string;
    teamA?: [string, string];
    teamB?: [string, string];
  }>;
  /** 시간대 순서 변경 (없으면 생성된 순서) */
  slotOrder?: number[] | null;
}

/** 자동 대진은 시드로 다시 만들 수 있어 시간대 순서만 저장 */
export interface PersistedAutoSchedule {
  mode: "auto";
  slotOrder: number[] | null;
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
