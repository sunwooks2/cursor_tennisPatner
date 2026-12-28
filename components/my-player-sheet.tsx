"use client";

import { useEffect, useState } from "react";
import { buildPlayerGroups } from "@/components/player-highlight-chips";
import { getBallFace, PLAYER_SHEET_ART } from "@/lib/title-art";
import type { GeneratedSchedule } from "@/lib/types";

interface MyPlayerSheetProps {
  generated: GeneratedSchedule;
  /** 지난번에 고른 이름과 같은 선수 */
  suggestion: { player: string; name: string } | null;
  selected: string | null;
  /** 모든 경기가 끝난 대진: 고르면 결과 카드가 열림 */
  finished: boolean;
  onSelect: (player: string, name: string) => void;
  onGuest: () => void;
  onClose: () => void;
}

function Art({ svg }: { svg: string }) {
  return <svg viewBox="0 0 270 220" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** 대진표를 처음 열었을 때 내가 누구인지 고르는 창 */
export function MyPlayerSheet({ generated, suggestion, selected, finished, onSelect, onGuest, onClose }: MyPlayerSheetProps) {
  const [showList, setShowList] = useState(!suggestion);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const groups = buildPlayerGroups(
    [...generated.males, ...generated.females],
    generated.mode,
    generated.teamInfo,
    generated.males
  );

  return (
    <div className="score-sheet-root no-print" role="presentation" onClick={onClose}>
      <div
        className="score-sheet-panel my-player-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="my-player-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="my-player-sheet__hero" aria-hidden>
          <Art svg={suggestion && !showList ? PLAYER_SHEET_ART.me : PLAYER_SHEET_ART.hello} />
        </div>
        <h2 id="my-player-title" className="m-0 text-center text-[1.375rem] font-extrabold leading-snug text-[var(--text)]">
          {suggestion && !showList ? `${suggestion.name}님 맞죠?` : "선수이신가요?"}
        </h2>
        <p className="m-0 mt-0.5 text-center text-sm leading-relaxed text-[var(--muted)]">
          {suggestion && !showList
            ? finished
              ? "경기가 다 끝났어요. 결과 카드를 보여드릴게요!"
              : "내 차례와 경기 결과를 알려드릴게요."
            : finished
              ? "이름을 누르면 내 결과 카드를 보여드려요!"
              : "이름을 누르면 내 차례와 경기 결과를 알려드려요."}
        </p>

        {showList && (
          <div className="my-player-list">
            {groups.map((group, groupIndex) => (
              <div
                key={group.label}
                role="group"
                aria-label={group.label}
                className={groupIndex === 0 ? "my-player-list__first" : "my-player-list__second"}
              >
                <span className="my-player-list__label">{group.label}</span>
                {group.players.map(({ key, label }, index) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected === key}
                    onClick={() => onSelect(key, label)}
                  >
                    <svg
                      viewBox="67 50 136 136"
                      aria-hidden
                      dangerouslySetInnerHTML={{ __html: getBallFace(index + groupIndex * 2) }}
                    />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        {suggestion && !showList && (
          <div className="score-sheet-actions mt-4">
            <button
              type="button"
              className="score-sheet-action-btn score-sheet-action-btn--secondary"
              onClick={() => setShowList(true)}
            >
              다른 이름이에요
            </button>
            <button
              type="button"
              className="score-sheet-action-btn score-sheet-action-btn--primary"
              onClick={() => onSelect(suggestion.player, suggestion.name)}
            >
              네, 맞아요
            </button>
          </div>
        )}
        <div className={`score-sheet-actions ${suggestion && !showList ? "mt-2" : "mt-4"}`}>
          <button
            type="button"
            className="score-sheet-action-btn score-sheet-action-btn--secondary my-player-sheet__passerby"
            onClick={onGuest}
          >
            <Art svg={PLAYER_SHEET_ART.passerby} />
            지나가는 행인이에요
          </button>
        </div>
        <p className="m-0 mt-2 text-center text-xs text-[var(--muted)]">고른 이름은 이 기기에만 저장돼요.</p>
      </div>
    </div>
  );
}
