"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  CONTACT_MAX_LENGTH,
  MATCH_REQUEST_HASH,
  MESSAGE_MAX_LENGTH,
  NEGOTIABLE,
  NEGOTIABLE_FIELDS,
  TEAM_MAX_LENGTH,
} from "@/lib/match-request";
import { MATCH_REQUEST_ART } from "@/lib/title-art";
import { trackEvent } from "@/lib/track-event";

const EMPTY = { team: "", contact: "", date: "", place: "", people: "", message: "", website: "" };

function Art({ svg, className }: { svg: string; className: string }) {
  return (
    <svg viewBox="0 0 270 220" className={className} aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
  );
}

function MatchRequestSheet({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState(EMPTY);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setField = (key: keyof typeof EMPTY, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/match-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "신청을 보내지 못했어요.");
        return;
      }
      trackEvent("교류전 신청 완료");
      setIsDone(true);
    } catch {
      setError("네트워크 오류가 발생했어요. 다시 눌러주세요.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    // 적던 내용이 날아가지 않게 바깥을 눌러도 닫지 않음
    <div className="score-sheet-root no-print" role="presentation">
      <div
        className="score-sheet-panel match-request"
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-request-title"
      >
        <div className="match-request__hero">
          <Art svg={isDone ? MATCH_REQUEST_ART.sent : MATCH_REQUEST_ART.versus} className="match-request__art" />
          <button type="button" aria-label="닫기" disabled={isSubmitting} onClick={onClose}>
            ✕
          </button>
        </div>
        <h2 id="match-request-title" className="m-0 text-center text-[1.375rem] font-extrabold leading-snug">
          {isDone ? "도전장이 도착했어요!" : "교류전 신청"}
        </h2>
        <p className="m-0 mt-0.5 text-center text-sm leading-relaxed text-[var(--muted)]">
          {isDone ? `${form.team.trim()} 팀, 남겨주신 연락처로 답장드릴게요.` : "정해지지 않은 건 협의로 두면 돼요."}
        </p>

        {isDone ? (
          <div className="score-sheet-actions mt-4">
            <button type="button" className="score-sheet-action-btn score-sheet-action-btn--primary" onClick={onClose}>
              확인
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="match-request__form">
            <label>
              <span>팀 이름</span>
              <input
                required
                maxLength={TEAM_MAX_LENGTH}
                value={form.team}
                onChange={(e) => setField("team", e.target.value)}
                placeholder="예) 스매시 클럽"
              />
            </label>
            {NEGOTIABLE_FIELDS.map(({ key, label, placeholder, maxLength }) => (
              <div key={key} className="match-request__row">
                <label>
                  <span>{label}</span>
                  <input
                    maxLength={maxLength}
                    value={form[key]}
                    onChange={(e) => setField(key, e.target.value)}
                    placeholder={placeholder}
                  />
                </label>
                <button
                  type="button"
                  aria-label={`${label} ${NEGOTIABLE}`}
                  aria-pressed={!form[key].trim()}
                  onClick={() => setField(key, "")}
                >
                  {NEGOTIABLE}
                </button>
              </div>
            ))}
            <label>
              <span>한마디</span>
              <input
                maxLength={MESSAGE_MAX_LENGTH}
                value={form.message}
                onChange={(e) => setField("message", e.target.value)}
                placeholder="예) 벌금통 들고 갈게요! (선택)"
              />
            </label>
            <label>
              <span>연락처</span>
              <input
                required
                maxLength={CONTACT_MAX_LENGTH}
                value={form.contact}
                onChange={(e) => setField("contact", e.target.value)}
                placeholder="답장 받을 카톡 ID나 전화번호"
              />
            </label>
            <input
              name="website"
              value={form.website}
              onChange={(e) => setField("website", e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="hidden"
            />
            {error && (
              <p role="alert" className="m-0 text-sm text-red-600">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="score-sheet-action-btn score-sheet-action-btn--primary"
            >
              {isSubmitting ? "보내는 중" : "도전장 보내기"}
            </button>
            <p className="m-0 text-center text-xs text-[var(--muted)]">연락처는 교류전 답장에만 써요.</p>
          </form>
        )}
      </div>
    </div>
  );
}

/** 첫 화면의 교류전 신청 카드. /#match 로 들어오면 신청 창을 바로 엶 */
export function MatchRequestBanner({ showButton }: { showButton: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const openFromHash = () => {
      if (window.location.hash === MATCH_REQUEST_HASH) setOpen(true);
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  const close = () => {
    setOpen(false);
    if (window.location.hash === MATCH_REQUEST_HASH) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  };

  return (
    <>
      {showButton && (
        <button
          type="button"
          className="home-card home-card--match"
          onClick={() => {
            trackEvent("교류전 신청 열기");
            setOpen(true);
          }}
        >
          <Art svg={MATCH_REQUEST_ART.versus} className="home-card__art" />
          <span>
            <strong>교류전 신청</strong>
            <small>한판 어때요?</small>
          </span>
        </button>
      )}
      {open && <MatchRequestSheet onClose={close} />}
    </>
  );
}
