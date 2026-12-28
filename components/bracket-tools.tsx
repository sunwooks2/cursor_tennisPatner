import type { ReactNode } from "react";

interface BracketToolsProps {
  /** 공평한 대진 찾기를 쓸 수 없으면(수동 격자) null */
  onFindFair: (() => void) | null;
  findingFair: boolean;
  /** 이 화면에서 만든 대진 중 몇 번째인지 */
  position: number;
  total: number;
  onMove: (step: -1 | 1) => void;
  children?: ReactNode;
}

/** 대진을 만든 뒤 쓰는 도구: 공평한 대진 찾기, 이전·다음 대진 */
export function BracketTools({ onFindFair, findingFair, position, total, onMove, children }: BracketToolsProps) {
  if (!onFindFair && total < 2 && !children) return null;

  return (
    <div className="bracket-tools no-print">
      {(onFindFair || total > 1) && (
        <div className="bracket-tools__row">
          {onFindFair && (
            <button type="button" className="btn btn-ghost" onClick={onFindFair} disabled={findingFair}>
              {findingFair ? "비교하는 중…" : "더 공평한 대진 찾기"}
            </button>
          )}
          {total > 1 && (
            <div className="bracket-tools__history" role="group" aria-label="만든 대진 넘겨보기">
              <button
                type="button"
                aria-label="이전 대진"
                disabled={position <= 1 || findingFair}
                onClick={() => onMove(-1)}
              >
                ‹
              </button>
              <span>
                {position}/{total}번째
              </span>
              <button
                type="button"
                aria-label="다음 대진"
                disabled={position >= total || findingFair}
                onClick={() => onMove(1)}
              >
                ›
              </button>
            </div>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
