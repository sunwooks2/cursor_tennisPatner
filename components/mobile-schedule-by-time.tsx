import type { MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from "react";
import { isRestSlotForPlayer, matchIncludesPlayer } from "@/lib/match-highlight";
import { RestTimeView } from "@/components/rest-time-view";
import { getScoreForSlot, ScheduleSlotCell } from "@/components/schedule-slot-cell";
import type { ManualMatchTarget } from "@/components/manual-match-sheet";
import type { ScoreEditorTarget } from "@/components/match-score-sheet";
import type { MatchScores } from "@/lib/match-scores";
import type { ScheduleMatch, TeamScheduleInfo } from "@/lib/types";

interface MobileScheduleByTimeProps {
  slots: Array<[string, ScheduleMatch[]]>;
  visibleCourts: number[];
  teamInfo?: TeamScheduleInfo;
  highlightedPlayer: string | null;
  highlightActive: boolean;
  matchScores: MatchScores;
  manualMode?: boolean;
  onEditScore: (target: ScoreEditorTarget) => void;
  onEditManual?: (target: ManualMatchTarget) => void;
  /** 시간대 끌어서 옮기기: 끄는 중인 시간대 */
  draggingTime?: string | null;
  dropClassFor?: (time: string) => string;
  /** 카드를 꾹 누르면 끌기 시작 */
  onSlotTouchStart?: (time: string, e: ReactTouchEvent) => void;
  /** 시간 칸을 마우스로 누르면 끌기 시작 */
  onSlotMouseDown?: (time: string, e: ReactMouseEvent) => void;
}

export function MobileScheduleByTime({
  slots,
  visibleCourts,
  teamInfo,
  highlightedPlayer,
  highlightActive,
  matchScores,
  manualMode = false,
  onEditScore,
  onEditManual,
  draggingTime = null,
  dropClassFor,
  onSlotTouchStart,
  onSlotMouseDown,
}: MobileScheduleByTimeProps) {
  const showCourtLabel = visibleCourts.length > 1;

  const timeCards = slots
    .map(([time, list]) => {
      if (highlightedPlayer && isRestSlotForPlayer(list, highlightedPlayer, visibleCourts)) {
        return { time, isRest: true as const, rows: [] };
      }

      const rows = visibleCourts
        .map((court) => ({
          court,
          match: list.find((item) => item.court === court),
        }))
        .filter(({ match }) => {
          if (!highlightedPlayer) return true;
          return matchIncludesPlayer(match, highlightedPlayer);
        });

      return { time, isRest: false as const, rows };
    })
    .filter(({ isRest, rows }) => !highlightedPlayer || isRest || rows.length > 0);

  if (timeCards.length === 0 && highlightedPlayer) {
    return <p className="m-0 text-sm text-[var(--muted)]">{highlightedPlayer} 선수의 경기가 없습니다.</p>;
  }

  return (
    <div className="grid gap-2">
      {timeCards.map(({ time, isRest, rows }) => (
        <article
          key={time}
          data-slot-time={time}
          onTouchStart={onSlotTouchStart ? (e) => onSlotTouchStart(time, e) : undefined}
          onContextMenu={onSlotTouchStart ? (e) => e.preventDefault() : undefined}
          className={`slot-drag-touch flex overflow-hidden rounded-lg border bg-white ${
            isRest ? "border-dashed border-[var(--line)] bg-[#f8fafc]" : "border-[var(--line)]"
          } ${draggingTime === time ? "slot-dragging" : ""} ${dropClassFor?.(time) ?? ""}`}
        >
          <div
            onMouseDown={onSlotMouseDown ? (e) => onSlotMouseDown(time, e) : undefined}
            className={`schedule-time-col slot-drag-handle ${
              isRest
                ? "bg-[#f3f6fa] text-[var(--muted)]"
                : "bg-[#f8fafc] text-[var(--text)]"
            }`}
          >
            <span>{time}</span>
            <span aria-hidden className="slot-drag-handle__grip export-exclude">
              ⋮⋮
            </span>
          </div>
          {isRest ? (
            <div className="schedule-mobile-row schedule-mobile-row--rest min-w-0 flex-1">
              <RestTimeView />
            </div>
          ) : (
            <div className="min-w-0 flex-1 divide-y divide-[var(--line)]">
              {rows.map(({ court, match }) => (
                <div key={`${time}-${court}`} className="schedule-mobile-row">
                  {showCourtLabel && (
                    <span className="w-10 shrink-0 text-xs font-semibold text-[var(--muted)]">
                      코트{court}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <ScheduleSlotCell
                      time={time}
                      court={court}
                      match={match}
                      teamInfo={teamInfo}
                      highlightedPlayer={highlightActive ? highlightedPlayer : null}
                      score={getScoreForSlot(matchScores, time, court)}
                      manualMode={manualMode}
                      onEditScore={onEditScore}
                      onEditManual={onEditManual}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
