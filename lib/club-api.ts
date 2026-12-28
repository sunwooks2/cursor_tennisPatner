import type { Club, ClubOp, ClubResults } from "@/lib/club";

type ClubResponse = { ok: boolean; error?: string; club?: Club; results?: ClubResults };

async function request(url: string, body?: unknown): Promise<ClubResponse> {
  let res: Response;
  try {
    res = await fetch(
      url,
      body === undefined
        ? undefined
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    );
  } catch {
    throw new Error("인터넷 연결을 확인해주세요.");
  }
  const data = (await res.json().catch(() => null)) as ClubResponse | null;
  if (!res.ok || !data?.ok) throw new Error(data?.error ?? "요청을 처리하지 못했어요.");
  return data;
}

export async function fetchClub(id: string): Promise<{ club: Club; results: ClubResults }> {
  const { club, results } = await request(`/api/club?id=${id}`);
  return { club: club!, results: results ?? {} };
}

export const fetchClubPlayers = async (id: string): Promise<Club> =>
  (await request(`/api/club?id=${id}&lite=1`)).club!;

export const createClub = async (name: string): Promise<Club> =>
  (await request("/api/club", { create: name })).club!;

let queue: Promise<unknown> = Promise.resolve();

/** 같은 화면에서 연달아 저장하면 순서대로 처리 */
export function updateClub(id: string, ops: ClubOp[]): Promise<Club> {
  const run = async () => (await request("/api/club", { id, ops })).club!;
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
}

export function saveClubResults(id: string, results: ClubResults): Promise<unknown> {
  const run = () => request("/api/club", { id, results });
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
}

/** 이 기기에서 연 클럽. 가장 최근 것이 맨 앞 */
export type KnownClub = Pick<Club, "id" | "name" | "players">;
const KNOWN_KEY = "tennis-clubs";
const dataKey = (id: string) => `tennis-club:${id}`;

export function readKnownClubs(): KnownClub[] {
  try {
    const clubs = JSON.parse(window.localStorage.getItem(KNOWN_KEY) ?? "[]");
    return Array.isArray(clubs) ? clubs.filter((c) => c?.id && c?.name && Array.isArray(c.players)) : [];
  } catch {
    return [];
  }
}

function writeKnownClubs(clubs: KnownClub[]): void {
  try {
    window.localStorage.setItem(KNOWN_KEY, JSON.stringify(clubs.slice(0, 5)));
  } catch {
    // 저장소를 쓸 수 없는 브라우저: 링크로만 열 수 있음
  }
}

export function rememberClub({ id, name, players }: KnownClub): void {
  writeKnownClubs([{ id, name, players }, ...readKnownClubs().filter((c) => c.id !== id)]);
}

export function forgetClub(id: string): void {
  writeKnownClubs(readKnownClubs().filter((c) => c.id !== id));
  try {
    window.localStorage.removeItem(dataKey(id));
  } catch {
    // 위와 같음
  }
}

/** 다시 열 때 바로 보여줄 마지막 화면 */
export function readClubCache(id: string): { club: Club; results: ClubResults } | null {
  try {
    const data = JSON.parse(window.localStorage.getItem(dataKey(id)) ?? "null");
    return data?.club?.id === id && data.results ? data : null;
  } catch {
    return null;
  }
}

export function writeClubCache(club: Club, results: ClubResults): void {
  try {
    window.localStorage.setItem(dataKey(club.id), JSON.stringify({ club, results }));
  } catch {
    // 위와 같음
  }
}

/** 붙여넣은 글에서 클럽 id를 찾음 */
export const findClubId = (text: string): string | null => text.match(/\/club\/([0-9a-f]{16})\b/)?.[1] ?? null;
