"use client";

import { useEffect } from "react";
import type { ScoreMoment } from "@/lib/score-moments";
import { getTitleArt } from "@/lib/title-art";

const SHOW_MS = 4_000;

/** 화면 위쪽에 잠깐 나왔다 사라지는 경기 소식. 누르면 바로 닫힘 */
export function ScoreMomentToast({ moment, onClose }: { moment: ScoreMoment; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  const { svg, background, color } = getTitleArt(moment.art);

  return (
    <div className="score-moment no-print" role="status" aria-live="polite">
      <button type="button" onClick={onClose} style={{ background, color }}>
        <svg viewBox="0 0 270 220" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
        <span>
          <strong>{moment.title}</strong>
          <span>{moment.text}</span>
        </span>
      </button>
    </div>
  );
}
