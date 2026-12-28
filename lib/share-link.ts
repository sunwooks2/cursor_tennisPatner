import { formatSlotOrder, isIdentitySlotOrder } from "@/lib/slot-order";
import type { ScheduleInput } from "@/lib/types";

function appendTeamRosterParams(q: URLSearchParams, prefix: string, roster: ScheduleInput["teamA"]): void {
  q.set(`${prefix}m`, String(roster.maleCount));
  q.set(`${prefix}f`, String(roster.femaleCount));
  if (roster.name.trim()) q.set(`${prefix}n`, roster.name.trim());
  if (roster.maleNames.some((n) => n.trim())) {
    q.set(`${prefix}mn`, roster.maleNames.join("|"));
  }
  if (roster.femaleNames.some((n) => n.trim())) {
    q.set(`${prefix}fn`, roster.femaleNames.join("|"));
  }
}

export function buildScheduleSearchParams(
  input: ScheduleInput,
  seed: number,
  eventId?: string | null,
  slotOrder?: readonly number[] | null,
  title?: string
): URLSearchParams {
  const q = new URLSearchParams({
    c: String(input.courtCount),
    s: input.startTime,
    e: input.endTime,
    d: String(input.matchMinutes),
    t: input.types.join(","),
  });

  if (input.mode !== "manual") {
    q.set("seed", String(seed));
  }

  if (input.mxdMin != null) {
    q.set("mxn", String(input.mxdMin));
  }

  if (input.mxdMax != null) {
    q.set("mx", String(input.mxdMax));
  }

  if (eventId) {
    q.set("eid", eventId);
  }

  // 링크 미리보기에 쓰는 이름. 화면에는 서버에 저장된 최신 이름을 우선 보여줌
  if (title) {
    q.set("name", title);
  }

  if (slotOrder && !isIdentitySlotOrder(slotOrder)) {
    q.set("so", formatSlotOrder(slotOrder));
  }

  if (input.mode === "manual") {
    q.set("mode", "manual");
    q.set("ml", input.manualLayout);
    if (input.manualLayout === "team") {
      appendTeamRosterParams(q, "ta", input.teamA);
      appendTeamRosterParams(q, "tb", input.teamB);
    } else {
      q.set("m", String(input.maleCount));
      q.set("f", String(input.femaleCount));
    }
  } else if (input.mode === "team") {
    q.set("mode", "team");
    appendTeamRosterParams(q, "ta", input.teamA);
    appendTeamRosterParams(q, "tb", input.teamB);
  } else {
    q.set("m", String(input.maleCount));
    q.set("f", String(input.femaleCount));
    if (input.maleNames.some((n) => n.trim())) {
      q.set("mn", input.maleNames.join("|"));
    }
    if (input.femaleNames.some((n) => n.trim())) {
      q.set("fn", input.femaleNames.join("|"));
    }
  }

  return q;
}

export function buildScheduleShareUrl(
  input: ScheduleInput,
  seed: number,
  eventId?: string | null,
  slotOrder?: readonly number[] | null,
  title?: string
): string {
  return `${window.location.origin}?${buildScheduleSearchParams(input, seed, eventId, slotOrder, title).toString()}`;
}

export function syncScheduleUrl(input: ScheduleInput, seed: number, eventId?: string | null): void {
  if (typeof window === "undefined") return;
  const query = buildScheduleSearchParams(input, seed, eventId).toString();
  const next = `${window.location.pathname}?${query}`;
  window.history.replaceState(null, "", next);
}

export function parseEventIdFromSearchParams(params: URLSearchParams): string | null {
  const eid = params.get("eid")?.trim();
  return eid || null;
}

export type ShareResult = "shared" | "copied";

export async function shareScheduleLink(url: string, name?: string): Promise<ShareResult> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: name ? `🎾 ${name}` : "🎾 Tennis 대진/점수계산기",
        text: name ? `${name} 대진표를 확인해보세요.` : "테니스 대진표를 확인해보세요.",
        url,
      });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw error;
      }
    }
  }

  await navigator.clipboard.writeText(url);
  return "copied";
}
