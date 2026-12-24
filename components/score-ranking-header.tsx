"use client";

import { useId, useState } from "react";

// 순서는 lib/score-ranking.ts의 compareScoreRanking과 같아야 합니다.
const CRITERIA = [
  "승이 많은 순",
  "패가 적은 순",
  "총 득점이 높은 순",
  "점수가 입력된 경기 수가 많은 순",
];

export function ScoreRankingHeader() {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="mb-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[var(--muted)]">점수 합산</p>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls={panelId}
          className="cursor-pointer rounded-full border border-[var(--line)] bg-[var(--bg)] px-2 py-1 text-[11px] font-medium leading-none text-[var(--muted)] hover:text-[var(--text)] print:hidden"
        >
          순위기준
        </button>
      </div>
      <div
        id={panelId}
        hidden={!open}
        className="mt-2 rounded-lg bg-[var(--bg)] px-3 py-2 text-xs leading-relaxed text-[var(--text)] print:hidden"
      >
        <ol className="m-0 list-decimal pl-4">
          {CRITERIA.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
        <p className="mt-1 text-[11px] text-[var(--muted)]">
          위에서부터 비교하고, 개인 순위는 모두 같으면 이름 가나다순이에요.
        </p>
      </div>
    </div>
  );
}
