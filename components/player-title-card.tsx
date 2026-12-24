import type { Ref } from "react";
import { getTitleArt } from "@/lib/title-art";
import type { PlayerTitle } from "@/lib/player-titles";

/** 이미지로 저장되는 4:5 칭호 카드 (360×450 고정 크기) */
export function PlayerTitleCard({
  title,
  displayName,
  ref,
}: {
  title: PlayerTitle;
  displayName: string;
  ref?: Ref<HTMLDivElement>;
}) {
  const { svg, background, color } = getTitleArt(title.id);

  return (
    <div ref={ref} className="title-card" style={{ background, color }}>
      <p className="title-card__name">{displayName}의 결과 카드</p>
      <div className="title-card__art">
        <svg viewBox="0 0 270 220" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <p className={`title-card__title ${title.title.length > 7 ? "title-card__title--long" : ""}`}>
        {title.title}
      </p>
      <p className="title-card__text">
        {title.fact}
        <br />
        {title.joke}
      </p>
      <p className="title-card__footer">
        <span>{title.matches}경기 출전</span>
        <span>Tennis 대진/점수계산기</span>
      </p>
    </div>
  );
}
