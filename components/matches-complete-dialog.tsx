"use client";

import { useEffect } from "react";

interface MatchesCompleteDialogProps {
  onClose: () => void;
  onShowRanking: () => void;
  onShowTitles: () => void;
  /** 선수를 고른 기기면 그 사람 카드를 바로 보여줌 */
  myName?: string | null;
}

export function MatchesCompleteDialog({
  onClose,
  onShowRanking,
  onShowTitles,
  myName = null,
}: MatchesCompleteDialogProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="score-sheet-root no-print" role="presentation" onClick={onClose}>
      <div
        className="score-sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="matches-complete-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <p id="matches-complete-title" className="m-0 text-xl font-bold text-[var(--text)]">
            🎾 모든 경기 끝!
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-xl text-[var(--muted)]"
          >
            ×
          </button>
        </div>
        <p className="m-0 mt-1 text-sm leading-relaxed text-[var(--text)]">
          최종 순위가 나왔어요. {myName ? `${myName}님의` : "당신의"} 결과 카드도 확인해보세요!
        </p>
        <div className="score-sheet-actions mt-4">
          <button
            type="button"
            className="score-sheet-action-btn score-sheet-action-btn--secondary"
            onClick={onShowRanking}
          >
            순위 보기
          </button>
          <button
            type="button"
            className="score-sheet-action-btn score-sheet-action-btn--primary"
            onClick={onShowTitles}
          >
            {myName ? "내 결과 카드 보기" : "결과 카드 보기"}
          </button>
        </div>
      </div>
    </div>
  );
}
