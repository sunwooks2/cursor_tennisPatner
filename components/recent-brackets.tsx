"use client";

import { useEffect, useState, type FormEvent } from "react";
import { detectInstallEnvironment } from "@/lib/install-app";
import {
  SAVED_PARAM,
  describeInput,
  findBracketQuery,
  forgetBracket,
  readRecentBrackets,
  seedSavedBracket,
  updateRecentBracket,
  type RecentBracket,
} from "@/lib/recent-brackets";
import { parseInputFromSearchParams } from "@/lib/parse-schedule-input";
import { mergeRosterIntoInput } from "@/lib/roster";
import { fetchEventRoster } from "@/lib/roster-api";
import { fetchEventSchedule } from "@/lib/schedule-api";
import { trackEvent } from "@/lib/track-event";

const COLLAPSED_COUNT = 3;

function formatViewedAt(time: number): string {
  const date = new Date(time);
  if (date.toDateString() === new Date().toDateString()) return "오늘 봤어요";
  return `${date.getMonth() + 1}/${date.getDate()}에 봤어요`;
}

function headingOf({ title, names, playerCount }: RecentBracket): string {
  if (title) return title;
  if (names.length === 0) return "이름 없는 대진";
  const shown = names.slice(0, 2);
  const rest = playerCount - shown.length;
  return rest > 0 ? `${shown.join(", ")} 외 ${rest}명` : shown.join(", ");
}

/** 첫 화면 맨 위의 최근 본 대진. 볼 것이 없으면 아무것도 그리지 않음 */
export function RecentBrackets() {
  const [brackets, setBrackets] = useState<RecentBracket[]>([]);
  const [installed, setInstalled] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setInstalled(detectInstallEnvironment() === "installed");
    const seeded = seedSavedBracket(new URLSearchParams(window.location.search).get(SAVED_PARAM));
    setBrackets(readRecentBrackets());

    if (seeded) {
      // 주소에는 이름이 빠져 있을 수 있어 서버에 저장된 대진 이름과 명단으로 채움
      void Promise.all([
        fetchEventSchedule(seeded.eventId).catch(() => null),
        fetchEventRoster(seeded.eventId).catch(() => null),
      ]).then(([schedule, roster]) => {
        const { input } = parseInputFromSearchParams(new URLSearchParams(seeded.query));
        updateRecentBracket(seeded.eventId, {
          title: schedule?.title ?? seeded.title,
          ...(roster ? describeInput(mergeRosterIntoInput(input, roster)) : {}),
        });
        if (!cancelled) setBrackets(readRecentBrackets());
      });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  if (brackets.length === 0 && !installed) return null;

  const openLink = (text: string) => {
    const query = findBracketQuery(text, window.location.host);
    if (!query) {
      setLinkError("대진 링크를 찾지 못했어요. 카톡에서 링크를 다시 복사해주세요.");
      return;
    }
    trackEvent("대진 링크 붙여넣기");
    window.location.assign(`/?${query}`);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    openLink(link);
  };

  const visible = expanded ? brackets : brackets.slice(0, COLLAPSED_COUNT);

  return (
    <section className="no-print mb-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
      <h2 className="mb-0 text-[1.1rem] font-semibold">최근 본 대진</h2>

      {brackets.length > 0 && (
        <ul className="recent-brackets">
          {visible.map((bracket) => {
            const heading = headingOf(bracket);
            return (
              <li key={bracket.eventId}>
                {/* 같은 페이지라서 새로 불러와야 다른 대진이 열림 */}
                <a href={`/?${bracket.query}`} onClick={() => trackEvent("최근 대진 열기")}>
                  <strong>{heading}</strong>
                  <span>
                    {bracket.startTime}~{bracket.endTime} · {bracket.courtCount}코트 ·{" "}
                    {bracket.playerCount}명 · {formatViewedAt(bracket.viewedAt)}
                  </span>
                </a>
                <button
                  type="button"
                  aria-label={`${heading} 목록에서 빼기`}
                  onClick={() => {
                    forgetBracket(bracket.eventId);
                    setBrackets(readRecentBrackets());
                  }}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {brackets.length > COLLAPSED_COUNT && (
        <button
          type="button"
          className="btn btn-ghost btn-compact mt-2"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? "접기" : `${brackets.length - COLLAPSED_COUNT}개 더 보기`}
        </button>
      )}

      {installed && (
        <form className="mt-3" onSubmit={handleSubmit}>
          <label htmlFor="bracket-link" className="mb-1.5 block text-xs text-[var(--muted)]">
            카톡에서 받은 대진은 링크를 복사해 붙여넣으면 열려요.
          </label>
          <div className="flex gap-2">
            <input
              id="bracket-link"
              type="text"
              inputMode="url"
              autoComplete="off"
              placeholder="대진 링크 붙여넣기"
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                setLinkError(null);
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text");
                if (findBracketQuery(text, window.location.host)) {
                  e.preventDefault();
                  openLink(text);
                }
              }}
              className="bracket-input"
            />
            <button type="submit" className="btn btn-primary shrink-0" disabled={!link.trim()}>
              열기
            </button>
          </div>
          {linkError && (
            <p role="alert" className="m-0 mt-1.5 text-xs text-[#c0392b]">
              {linkError}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
