import type { Club, ClubOp, ClubResults } from "@/lib/club";

type ClubResponse = { ok: boolean; error?: string; club?: Club; results?: ClubResults };

const PIN_KEY = "tennis-members-pin";
const CACHE_KEY = "tennis-members";

/** 한 번 맞힌 비밀번호는 이 기기에 기억. 없으면 보기만 가능 */
export function readPin(): string | null {
  try {
    return window.localStorage.getItem(PIN_KEY);
  } catch {
    return null;
  }
}

export function forgetPin(): void {
  try {
    window.localStorage.removeItem(PIN_KEY);
  } catch {
    // 저장소를 쓸 수 없는 브라우저
  }
}

async function request(url: string, body?: object): Promise<ClubResponse> {
  let res: Response;
  try {
    res = await fetch(
      url,
      body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    );
  } catch {
    throw new Error("인터넷 연결을 확인해주세요.");
  }
  const data = (await res.json().catch(() => null)) as ClubResponse | null;
  // 비밀번호가 바뀌었으면 다음에 다시 묻게 함
  if (res.status === 403) forgetPin();
  if (!res.ok || !data?.ok) throw new Error(data?.error ?? "요청을 처리하지 못했어요.");
  return data;
}

/** 맞으면 기억하고, 틀리면 에러 */
export async function unlockWithPin(pin: string): Promise<void> {
  await request("/api/club", { pin, check: true });
  try {
    window.localStorage.setItem(PIN_KEY, pin);
  } catch {
    // 저장소를 쓸 수 없는 브라우저
  }
}

export async function fetchClub(): Promise<{ club: Club; results: ClubResults }> {
  const { club, results } = await request("/api/club");
  return { club: club!, results: results ?? {} };
}

export const fetchClubPlayers = async (): Promise<Club> => (await request("/api/club?lite=1")).club!;

let queue: Promise<unknown> = Promise.resolve();

/** 같은 화면에서 연달아 저장하면 순서대로 처리 */
function enqueue(body: object): Promise<ClubResponse> {
  const run = () => request("/api/club", { ...body, pin: readPin() });
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
}

export const updateClub = async (ops: ClubOp[]): Promise<Club> => (await enqueue({ ops })).club!;

export const saveClubResults = (results: ClubResults): Promise<unknown> => enqueue({ results });

/** 다시 열 때 바로 보여줄 마지막 화면 */
export function readClubCache(): { club: Club; results: ClubResults } | null {
  try {
    const data = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? "null");
    return Array.isArray(data?.club?.players) && Array.isArray(data.club.events) && data.results ? data : null;
  } catch {
    return null;
  }
}

export function writeClubCache(club: Club, results: ClubResults): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ club, results }));
  } catch {
    // 저장소를 쓸 수 없는 브라우저
  }
}
