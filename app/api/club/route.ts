import { NextResponse } from "next/server";
import {
  ClubError,
  EMPTY_CLUB,
  applyClubOp,
  normalizeClub,
  normalizeEventResult,
  type Club,
  type ClubOp,
  type ClubResults,
} from "@/lib/club";
import { postToGoogleScript } from "@/lib/google-script-server";

/** 구글시트 한 칸에 들어가는 글자 수(5만)보다 조금 작게 */
const MAX_CELL_LENGTH = 48_000;
const MAX_OPS = 20;

const LOAD_ERROR = "멤버 기록을 불러오지 못했어요. 잠시 후 다시 열어주세요.";
const SAVE_ERROR = "저장하지 못했어요. 잠시 후 다시 눌러주세요.";

const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

// 대진표 시트에 전용 키로 저장해, 구글 스크립트를 고치지 않아도 됨 (이 키는 대진표 저장 주소로는 쓸 수 없음)
const CLUB_KEY = "club_members";
const pageKey = (page: number) => `${CLUB_KEY}_${page}`;

/** 저장소가 공개라 비밀번호는 코드에 두지 않고 환경변수로 받음 */
function checkPin(pin: unknown): "ok" | "wrong" | "missing" {
  const expected = process.env.MEMBERS_PIN;
  if (!expected) return "missing";
  return pin === expected ? "ok" : "wrong";
}

async function read(eid: string): Promise<unknown> {
  const result = await postToGoogleScript({ kind: "schedule_get", eid });
  // 구글이 오류 화면을 200으로 줄 때가 있어, 값이 아예 없으면 실패로 봄 (저장된 적 없으면 null)
  if (!result.ok || result.schedule === undefined) throw new Error("load_failed");
  return result.schedule;
}

async function write(eid: string, value: unknown): Promise<void> {
  const payload = JSON.stringify(value);
  if (payload.length > MAX_CELL_LENGTH) throw new ClubError("담을 수 있는 기록이 꽉 찼어요.");
  const result = await postToGoogleScript({ kind: "schedule_save", eid, schedule: payload });
  if (!result.ok) throw new Error("save_failed");
}

async function loadClub(): Promise<Club> {
  const saved = await read(CLUB_KEY);
  if (saved === null) return EMPTY_CLUB;
  const club = normalizeClub(saved);
  // 알아볼 수 없는 값을 빈 기록으로 덮어쓰지 않게 막음
  if (!club) throw new Error("broken_club");
  return club;
}

function parseResults(value: unknown): ClubResults {
  const results: ClubResults = {};
  for (const [eid, raw] of Object.entries((value as { results?: object } | null)?.results ?? {})) {
    const result = normalizeEventResult(raw);
    if (result) results[eid] = result;
  }
  return results;
}

export async function GET(req: Request) {
  try {
    const club = await loadClub();
    if (new URL(req.url).searchParams.has("lite")) return NextResponse.json({ ok: true, club });
    const pages = [...new Set(club.events.map((e) => e.page))];
    const loaded = await Promise.all(pages.map(async (page) => parseResults(await read(pageKey(page)))));
    return NextResponse.json({ ok: true, club, results: Object.assign({}, ...loaded) });
  } catch {
    return fail(LOAD_ERROR, 502);
  }
}

async function saveResults(incoming: ClubResults): Promise<void> {
  const club = await loadClub();
  const pages = new Set(club.events.filter((e) => incoming[e.eid]).map((e) => e.page));
  for (const page of pages) {
    const merged = parseResults(await read(pageKey(page)));
    const results: ClubResults = {};
    for (const { eid } of club.events.filter((e) => e.page === page)) {
      const next = incoming[eid];
      const previous = merged[eid];
      const result = next && previous && previous.at > next.at ? previous : (next ?? previous);
      if (result) results[eid] = result;
    }
    await write(pageKey(page), { results });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;

    const pin = checkPin(body.pin);
    if (pin === "missing") return fail("아직 비밀번호가 설정되지 않았어요.", 500);
    if (pin === "wrong") {
      // 마구 눌러 맞히기 어렵게 늦게 답함
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return fail("비밀번호가 달라요.", 403);
    }
    if (body.check === true) return NextResponse.json({ ok: true });

    if (body.results !== undefined) {
      await saveResults(parseResults({ results: body.results }));
      return NextResponse.json({ ok: true });
    }

    if (!Array.isArray(body.ops) || body.ops.length === 0 || body.ops.length > MAX_OPS) {
      return fail("요청이 올바르지 않아요.", 400);
    }
    // 다른 사람이 바꾼 내용이 지워지지 않게, 저장된 최신 기록에 바뀐 부분만 반영
    const club = (body.ops as ClubOp[]).reduce(applyClubOp, await loadClub());
    await write(CLUB_KEY, club);
    return NextResponse.json({ ok: true, club });
  } catch (error) {
    if (error instanceof ClubError) return fail(error.message, 400);
    return fail(SAVE_ERROR, 502);
  }
}
