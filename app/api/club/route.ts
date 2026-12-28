import { NextResponse } from "next/server";
import {
  ClubError,
  applyClubOp,
  isClubId,
  normalizeClub,
  normalizeClubName,
  normalizeEventResult,
  type Club,
  type ClubOp,
  type ClubResults,
} from "@/lib/club";
import { postToGoogleScript } from "@/lib/google-script-server";

/** 구글시트 한 칸에 들어가는 글자 수(5만)보다 조금 작게 */
const MAX_CELL_LENGTH = 48_000;
const MAX_OPS = 20;

const LOAD_ERROR = "클럽 기록을 불러오지 못했어요. 잠시 후 다시 열어주세요.";
const SAVE_ERROR = "저장하지 못했어요. 잠시 후 다시 눌러주세요.";

const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

// 클럽은 대진표 시트에 전용 키로 저장해, 구글 스크립트를 고치지 않아도 됨
const clubKey = (id: string) => `club_${id}`;
const pageKey = (id: string, page: number) => `club_${id}_${page}`;

async function read(eid: string): Promise<unknown> {
  const result = await postToGoogleScript({ kind: "schedule_get", eid });
  // 구글이 오류 화면을 200으로 줄 때가 있어, 값이 아예 없으면 실패로 봄 (저장된 적 없으면 null)
  if (!result.ok || result.schedule === undefined) throw new Error("load_failed");
  return result.schedule;
}

async function write(eid: string, value: unknown): Promise<void> {
  const payload = JSON.stringify(value);
  if (payload.length > MAX_CELL_LENGTH) throw new ClubError("클럽에 담을 수 있는 기록이 꽉 찼어요.");
  const result = await postToGoogleScript({ kind: "schedule_save", eid, schedule: payload });
  if (!result.ok) throw new Error("save_failed");
}

const loadClub = async (id: string): Promise<Club | null> => normalizeClub(await read(clubKey(id)));

function parseResults(value: unknown): ClubResults {
  const results: ClubResults = {};
  for (const [eid, raw] of Object.entries((value as { results?: object } | null)?.results ?? {})) {
    const result = normalizeEventResult(raw);
    if (result) results[eid] = result;
  }
  return results;
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const id = params.get("id");
  if (!isClubId(id)) return fail("클럽 링크가 올바르지 않아요.", 400);
  try {
    const club = await loadClub(id);
    if (!club) return fail("없는 클럽이에요. 링크를 다시 확인해주세요.", 404);
    if (params.has("lite")) return NextResponse.json({ ok: true, club });
    const pages = [...new Set(club.events.map((e) => e.page))];
    const loaded = await Promise.all(pages.map(async (page) => parseResults(await read(pageKey(id, page)))));
    return NextResponse.json({ ok: true, club, results: Object.assign({}, ...loaded) });
  } catch {
    return fail(LOAD_ERROR, 502);
  }
}

async function saveResults(id: string, incoming: ClubResults): Promise<void> {
  const club = await loadClub(id);
  if (!club) throw new ClubError("없는 클럽이에요.");
  const pages = new Set(club.events.filter((e) => incoming[e.eid]).map((e) => e.page));
  for (const page of pages) {
    const merged = parseResults(await read(pageKey(id, page)));
    const results: ClubResults = {};
    for (const { eid } of club.events.filter((e) => e.page === page)) {
      const next = incoming[eid];
      const previous = merged[eid];
      const result = next && previous && previous.at > next.at ? previous : (next ?? previous);
      if (result) results[eid] = result;
    }
    await write(pageKey(id, page), { results });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;

    if (body.create !== undefined) {
      const name = normalizeClubName(body.create);
      if (!name) return fail("클럽 이름을 입력해주세요.", 400);
      const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
      const club: Club = { id, name, players: [], events: [], guests: [] };
      await write(clubKey(id), club);
      return NextResponse.json({ ok: true, club });
    }

    const id = body.id;
    if (!isClubId(id)) return fail("클럽 링크가 올바르지 않아요.", 400);

    if (body.results !== undefined) {
      await saveResults(id, parseResults({ results: body.results }));
      return NextResponse.json({ ok: true });
    }

    if (!Array.isArray(body.ops) || body.ops.length === 0 || body.ops.length > MAX_OPS) {
      return fail("요청이 올바르지 않아요.", 400);
    }
    // 다른 사람이 바꾼 내용이 지워지지 않게, 저장된 최신 클럽에 바뀐 부분만 반영
    const latest = await loadClub(id);
    if (!latest) return fail("없는 클럽이에요. 링크를 다시 확인해주세요.", 404);
    const club = (body.ops as ClubOp[]).reduce(applyClubOp, latest);
    await write(clubKey(id), club);
    return NextResponse.json({ ok: true, club });
  } catch (error) {
    if (error instanceof ClubError) return fail(error.message, 400);
    return fail(SAVE_ERROR, 502);
  }
}
