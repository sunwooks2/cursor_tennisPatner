"use client";

import { useCallback, useEffect, useState } from "react";
import { TUTORIAL_ART } from "@/lib/title-art";
import { trackEvent } from "@/lib/track-event";

/** "나도 생성하기"로 온 경우를 표시. 처음이면 사용법을 볼지 물어봄 */
export const TUTORIAL_HASH = "#start";
const SEEN_KEY = "tennis-tutorial-seen";

const STEPS = [
  { art: TUTORIAL_ART.settings, title: "1. 코트, 시간, 인원 고르기", text: "오늘 모임에 맞게 숫자만 골라주세요." },
  { art: TUTORIAL_ART.create, title: "2. “대진 생성” 누르기", text: "마음에 안 들면 “다시 생성”을 누르면 돼요." },
  { art: TUTORIAL_ART.names, title: "3. “선수등록”으로 이름 넣기", text: "대진표가 나오면 제목 옆에 버튼이 있어요." },
  { art: TUTORIAL_ART.share, title: "4. “대진공유”로 카톡에 보내기", text: "점수를 넣으면 순위와 결과 카드가 자동으로 나와요!" },
];

function hasSeen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // 저장소를 쓸 수 없는 브라우저: 다음에 다시 물어봄
  }
}

/** 사용법 버튼과 안내 창 */
export function TutorialButton() {
  /** null: 닫힘, -1: 볼지 묻는 화면, 0부터: 안내 순서 */
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    if (window.location.hash !== TUTORIAL_HASH) return;
    // 새로고침했을 때 다시 묻지 않도록 주소에서 지움
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    if (!hasSeen()) setStep(-1);
  }, []);

  const close = useCallback(() => {
    markSeen();
    setStep(null);
  }, []);

  const isOpen = step !== null;
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, close]);

  const start = (from: string) => {
    trackEvent("사용법 보기", { from });
    setStep(0);
  };

  const page =
    step === null
      ? null
      : step < 0
        ? { art: TUTORIAL_ART.hello, title: "대진표 처음 만드세요?", text: "4장만 넘기면 바로 만들 수 있어요." }
        : STEPS[step];

  return (
    <>
      <button type="button" className="btn btn-ghost btn-compact shrink-0" onClick={() => start("버튼")}>
        사용법
      </button>

      {page && step !== null && (
        <div className="score-sheet-root no-print" role="presentation" onClick={close}>
          <div
            className="score-sheet-panel my-player-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tutorial-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="my-player-sheet__hero" aria-hidden>
              <svg key={step} viewBox="0 0 270 220" dangerouslySetInnerHTML={{ __html: page.art }} />
            </div>
            <div aria-live="polite" className="text-center">
              <h2 id="tutorial-title" className="m-0 text-[1.25rem] font-extrabold leading-snug text-[var(--text)]">
                {page.title}
              </h2>
              <p className="m-0 mt-1 min-h-[2.8rem] text-sm leading-relaxed text-[var(--muted)]">{page.text}</p>
            </div>

            {step >= 0 && (
              <div className="tutorial-dots" role="img" aria-label={`${STEPS.length}장 중 ${step + 1}장`}>
                {STEPS.map((item, i) => (
                  <span key={item.title} className={i === step ? "tutorial-dots__on" : ""} />
                ))}
              </div>
            )}

            <div className="score-sheet-actions mt-3">
              <button
                type="button"
                className="score-sheet-action-btn score-sheet-action-btn--secondary"
                onClick={() => {
                  if (step > 0) return setStep(step - 1);
                  if (step < 0) trackEvent("사용법 건너뛰기");
                  close();
                }}
              >
                {step < 0 ? "바로 만들래요" : step === 0 ? "그만 보기" : "이전"}
              </button>
              <button
                type="button"
                className="score-sheet-action-btn score-sheet-action-btn--primary"
                onClick={() => {
                  if (step < 0) start("나도 생성하기");
                  else if (step < STEPS.length - 1) setStep(step + 1);
                  else close();
                }}
              >
                {step < 0 ? "알려주세요!" : step < STEPS.length - 1 ? "다음" : "만들러 가기"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
