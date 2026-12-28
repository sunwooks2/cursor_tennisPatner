"use client";

import type { ReactNode } from "react";

/** 클럽 화면의 아래에서 올라오는 창. 적던 내용이 날아가지 않게 바깥을 눌러도 닫지 않음 */
export function ClubSheet({
  title,
  description,
  busy = false,
  error,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="score-sheet-root no-print" role="presentation">
      <div className="score-sheet-panel club-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="club-sheet__head">
          <h2>{title}</h2>
          <button type="button" aria-label="닫기" disabled={busy} onClick={onClose}>
            ✕
          </button>
        </div>
        {description && <p className="club-sheet__desc">{description}</p>}
        {children}
        {error && (
          <p role="alert" className="m-0 mt-3 text-sm text-red-600">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
