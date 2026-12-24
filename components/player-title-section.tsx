"use client";

import type { PlayerTitle } from "@/lib/player-titles";

interface PlayerTitleSectionProps {
  /** 모든 점수가 들어오기 전에는 null */
  titles: PlayerTitle[] | null;
  scoredCount: number;
  totalCount: number;
  allowTease: boolean;
  savingTease: boolean;
  getDisplayName: (player: string) => string;
  onSelect: (player: string) => void;
  onShowAll: () => void;
  onToggleTease: (allow: boolean) => void;
}

export function PlayerTitleSection({
  titles,
  scoredCount,
  totalCount,
  allowTease,
  savingTease,
  getDisplayName,
  onSelect,
  onShowAll,
  onToggleTease,
}: PlayerTitleSectionProps) {
  return (
    <section
      id="player-titles"
      className="no-print export-exclude mt-3 scroll-mt-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5"
    >
      <h2 className="m-0 text-lg font-bold leading-snug text-[var(--text)]">
        {titles ? "당신의 결과 카드를 확인해보세요!" : "결과 카드 준비 중"}
      </h2>
      <p className="m-0 mt-0.5 text-sm text-[var(--muted)]">
        {titles
          ? "무슨 카드를 받았을까요?"
          : `점수가 다 들어오면 한 명씩 카드가 공개돼요. (${scoredCount}/${totalCount}경기)`}
      </p>

      {titles ? (
        <button
          type="button"
          className="score-sheet-action-btn score-sheet-action-btn--secondary mt-3 w-full"
          onClick={onShowAll}
        >
          전체 카드 한 장으로 공유
        </button>
      ) : null}

      {titles ? (
        <ul className="title-list">
          {titles.map((item) => (
            <li key={item.player}>
              <button type="button" className="title-list__btn" onClick={() => onSelect(item.player)}>
                <span className="title-list__name">{getDisplayName(item.player)}</span>
                <span className="title-list__open">카드 보기</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <label className="mt-2 flex min-h-11 w-fit cursor-pointer items-center gap-1.5 text-xs text-[var(--muted)]">
        <input
          type="checkbox"
          checked={allowTease}
          disabled={savingTease}
          onChange={(e) => onToggleTease(e.target.checked)}
          className="h-4 w-4 accent-[#5a7200]"
        />
        놀리는 카드 포함
      </label>
    </section>
  );
}
