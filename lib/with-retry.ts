const RETRY_DELAY_MS = 1000;

export type LoadResult<T> = { ok: true; value: T } | { ok: false };

/** 실패하면 잠시 뒤 한 번 더 시도 */
export async function withRetry<T>(task: () => Promise<T>, delayMs = RETRY_DELAY_MS): Promise<T> {
  try {
    return await task();
  } catch {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return task();
  }
}

/** 재시도까지 실패하면 ok: false. "저장된 값 없음(null)"과 "불러오기 실패"를 구분하기 위함 */
export async function loadWithRetry<T>(task: () => Promise<T>): Promise<LoadResult<T>> {
  try {
    return { ok: true, value: await withRetry(task) };
  } catch {
    return { ok: false };
  }
}
