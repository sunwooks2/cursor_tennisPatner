import { normalizeBracketTitle } from "@/lib/bracket-title";
import { parseInputFromSearchParams } from "@/lib/parse-schedule-input";
import type { ScheduleInput } from "@/lib/types";

/** 이 기기에서 최근에 본 대진 */
export interface RecentBracket {
  eventId: string;
  /** 대진 주소의 ? 뒤쪽 */
  query: string;
  title: string;
  names: string[];
  playerCount: number;
  courtCount: number;
  startTime: string;
  endTime: string;
  viewedAt: number;
}

export const SAVED_PARAM = "saved";
const STORAGE_KEY = "tennis-recent-brackets";
const SEEDED_KEY = "tennis-recent-seeded";
const MAX_RECENT = 20;

export function readRecentBrackets(): RecentBracket[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((item) => item?.eventId && item?.query) : [];
  } catch {
    return [];
  }
}

function write(list: RecentBracket[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
  } catch {
    // 저장소를 쓸 수 없는 브라우저: 목록 없이 동작
  }
}

export function rememberBracket(bracket: RecentBracket): void {
  write([bracket, ...readRecentBrackets().filter((item) => item.eventId !== bracket.eventId)]);
}

export function updateRecentBracket(eventId: string, patch: Partial<RecentBracket>): void {
  write(readRecentBrackets().map((item) => (item.eventId === eventId ? { ...item, ...patch } : item)));
}

export function forgetBracket(eventId: string): void {
  write(readRecentBrackets().filter((item) => item.eventId !== eventId));
}

export function describeInput(
  input: ScheduleInput
): Pick<RecentBracket, "names" | "playerCount" | "courtCount" | "startTime" | "endTime"> {
  const isTeam = input.mode === "team" || (input.mode === "manual" && input.manualLayout === "team");
  const groups = isTeam ? [input.teamA, input.teamB] : [input];
  return {
    names: groups
      .flatMap((group) => [...group.maleNames, ...group.femaleNames])
      .map((name) => name.trim())
      .filter(Boolean),
    playerCount: groups.reduce((sum, group) => sum + group.maleCount + group.femaleCount, 0),
    courtCount: input.courtCount,
    startTime: input.startTime,
    endTime: input.endTime,
  };
}

export function isBracketQuery(params: URLSearchParams): boolean {
  return params.has("eid") && (params.has("seed") || params.get("mode") === "manual");
}

/** 붙여넣은 글에서 이 사이트의 대진 주소를 찾아 ? 뒤쪽만 돌려줌. 없으면 null */
export function findBracketQuery(text: string, host: string): string | null {
  for (const candidate of text.match(/https?:\/\/\S+/g) ?? []) {
    try {
      const url = new URL(candidate);
      if (url.host === host && isBracketQuery(url.searchParams)) return url.searchParams.toString();
    } catch {
      // 주소가 아니면 다음 후보 확인
    }
  }
  return null;
}

/**
 * 홈 화면에 저장할 때 보던 대진을 목록에 처음 한 번만 넣음 (직접 뺀 대진이 다시 생기지 않도록).
 * 새로 넣었으면 그 대진을 돌려줌
 */
export function seedSavedBracket(savedQuery: string | null): RecentBracket | null {
  if (!savedQuery) return null;
  const params = new URLSearchParams(savedQuery);
  const eventId = params.get("eid");
  if (!eventId || !isBracketQuery(params)) return null;
  try {
    if (window.localStorage.getItem(SEEDED_KEY) === eventId) return null;
    window.localStorage.setItem(SEEDED_KEY, eventId);
  } catch {
    return null;
  }
  if (readRecentBrackets().some((item) => item.eventId === eventId)) return null;
  const bracket: RecentBracket = {
    eventId,
    query: params.toString(),
    title: normalizeBracketTitle(params.get("name")) ?? "",
    ...describeInput(parseInputFromSearchParams(params).input),
    viewedAt: Date.now(),
  };
  rememberBracket(bracket);
  return bracket;
}
