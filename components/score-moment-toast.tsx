"use client";

import { useEffect } from "react";
import type { ScoreMoment } from "@/lib/score-moments";
import { getTitleArt } from "@/lib/title-art";

const SHOW_MS = 4_000;

/** 한 번에 보여주는 개수. 내 소식과 전체 소식이 함께 보임 */
const VISIBLE_COUNT = 2;

export interface QueuedMoment extends ScoreMoment {
  key: string;
}

/** 내 소식과 전체 소식을 번갈아 섞어, 먼저 뜨는 두 개에 둘 다 들어가게 함 */
export function mixMoments(mine: ScoreMoment[], everyone: ScoreMoment[]): ScoreMoment[] {
  const mixed: ScoreMoment[] = [];
  for (let i = 0; i < Math.max(mine.length, everyone.length); i += 1) {
    if (mine[i]) mixed.push(mine[i]);
    if (everyone[i]) mixed.push(everyone[i]);
  }
  return mixed;
}

/** 화면 위쪽에 잠깐 나왔다 사라지는 경기 소식 */
export function ScoreMomentToasts({
  moments,
  onClose,
}: {
  moments: QueuedMoment[];
  onClose: (key: string) => void;
}) {
  return (
    <div className="score-moments no-print">
      {moments.slice(0, VISIBLE_COUNT).map((moment) => (
        <ScoreMomentToast key={moment.key} moment={moment} onClose={onClose} />
      ))}
    </div>
  );
}

/** 누르면 바로 닫힘 */
function ScoreMomentToast({ moment, onClose }: { moment: QueuedMoment; onClose: (key: string) => void }) {
  const { key } = moment;
  useEffect(() => {
    const timer = window.setTimeout(() => onClose(key), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [key, onClose]);

  const { svg, background, color } = getTitleArt(moment.art);

  return (
    <div className="score-moment" role="status" aria-live="polite">
      <button type="button" onClick={() => onClose(key)} style={{ background, color }}>
        <svg viewBox="0 0 270 220" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
        <span>
          <strong>{moment.title}</strong>
          <span>{moment.text}</span>
        </span>
      </button>
    </div>
  );
}
