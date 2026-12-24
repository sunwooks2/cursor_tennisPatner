"use client";

import { PlayerTitleCard } from "@/components/player-title-card";
import { ResultImageSheet } from "@/components/result-image-sheet";
import type { PlayerTitle } from "@/lib/player-titles";
import { getTitleArt } from "@/lib/title-art";

interface PlayerTitleSheetProps {
  title: PlayerTitle;
  displayName: string;
  onClose: () => void;
  onShare: () => void;
}

export function PlayerTitleSheet({ title, displayName, onClose, onShare }: PlayerTitleSheetProps) {
  return (
    <ResultImageSheet
      label={`${displayName}의 결과 카드`}
      alt={`${displayName}의 결과 카드: ${title.title}. ${title.fact} ${title.joke}`}
      filename={`tennis-card-${displayName}.png`}
      shareTitle="테니스 결과 카드"
      shareText={`${displayName}의 결과 카드: ${title.title}`}
      shareLabel="카드 공유"
      background={getTitleArt(title.id).background}
      renderKey={`${displayName}|${title.id}|${title.fact}`}
      onClose={onClose}
      onShare={onShare}
    >
      <PlayerTitleCard title={title} displayName={displayName} />
    </ResultImageSheet>
  );
}
