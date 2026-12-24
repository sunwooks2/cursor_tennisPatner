const keyFor = (eventId: string) => `tennis-complete-seen:${eventId}`;

/** 이 기기에서 완료 알림을 이미 봤는지. 저장소를 못 쓰면 안 본 것으로 처리 */
export function hasSeenCompletion(eventId: string): boolean {
  try {
    return window.localStorage.getItem(keyFor(eventId)) === "1";
  } catch {
    return false;
  }
}

export function markCompletionSeen(eventId: string): void {
  try {
    window.localStorage.setItem(keyFor(eventId), "1");
  } catch {
    // 저장소를 쓸 수 없는 브라우저: 이번 화면에서만 기억
  }
}
