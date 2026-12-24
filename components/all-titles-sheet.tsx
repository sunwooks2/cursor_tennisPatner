"use client";

import { PlayerTitleCard } from "@/components/player-title-card";
import { ResultImageSheet } from "@/components/result-image-sheet";
import type { PlayerTitle } from "@/lib/player-titles";

const CARD_WIDTH = 360;
const GAP = 16;
const PADDING = 32;

function columnCount(cards: number): number {
  if (cards <= 4) return 2;
  if (cards <= 15) return 3;
  return 4;
}

interface AllTitlesSheetProps {
  titles: PlayerTitle[];
  getDisplayName: (player: string) => string;
  onClose: () => void;
  onShare: () => void;
}

/** 모든 참가자의 카드를 한 장의 이미지로 */
export function AllTitlesSheet({ titles, getDisplayName, onClose, onShare }: AllTitlesSheetProps) {
  const columns = columnCount(titles.length);
  const width = columns * CARD_WIDTH + (columns - 1) * GAP + PADDING * 2;

  return (
    <ResultImageSheet
      label="전체 결과 카드"
      alt={`전체 결과 카드: ${titles.map((t) => `${getDisplayName(t.player)} ${t.title}`).join(", ")}`}
      filename="tennis-cards-all.png"
      shareTitle="테니스 결과 카드"
      shareText={`${titles.length}명의 결과 카드`}
      shareLabel="전체 공유"
      background="#182433"
      renderKey={titles.map((t) => `${getDisplayName(t.player)}|${t.id}|${t.fact}`).join("/")}
      tall
      onClose={onClose}
      onShare={onShare}
    >
      <div className="title-board" style={{ width, padding: PADDING }}>
        <p className="title-board__heading">
          <span>우리들의 결과 카드</span>
          <span className="title-board__count">{titles.length}명</span>
        </p>
        <div className="title-board__grid" style={{ gap: GAP }}>
          {titles.map((title) => (
            <PlayerTitleCard
              key={title.player}
              title={title}
              displayName={getDisplayName(title.player)}
            />
          ))}
        </div>
      </div>
    </ResultImageSheet>
  );
}
