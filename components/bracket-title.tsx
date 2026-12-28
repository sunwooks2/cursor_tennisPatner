"use client";

import { useState, type FormEvent } from "react";
import { MAX_BRACKET_TITLE_LENGTH, normalizeBracketTitle } from "@/lib/bracket-title";

/** 대진표 제목. 누르면 그 자리에서 이름을 짓거나 바꿈 */
export function BracketTitle({
  title,
  onSave,
}: {
  title: string;
  /** 저장에 성공하면 true */
  onSave: (title: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (draft === null) {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="mb-0 min-w-0 break-words text-[1.1rem] font-semibold">
          {title || "생성된 대진표"}
        </h2>
        <button
          type="button"
          className="export-exclude btn btn-ghost btn-compact shrink-0"
          onClick={() => setDraft(title)}
        >
          {title ? "이름 수정" : "이름 짓기"}
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next = normalizeBracketTitle(draft) ?? "";
    if (next === title) {
      setDraft(null);
      return;
    }
    setSaving(true);
    const saved = await onSave(next);
    setSaving(false);
    if (saved) setDraft(null);
  };

  return (
    <form className="flex min-w-0 flex-1 items-center gap-1.5" onSubmit={handleSubmit}>
      <input
        type="text"
        aria-label="대진 이름"
        placeholder="예: 화요 정모"
        autoFocus
        autoComplete="off"
        maxLength={MAX_BRACKET_TITLE_LENGTH}
        value={draft}
        disabled={saving}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setDraft(null);
        }}
        className="bracket-input"
      />
      <button type="submit" className="btn btn-primary btn-compact shrink-0" disabled={saving}>
        {saving ? "저장 중" : "저장"}
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-compact shrink-0"
        disabled={saving}
        onClick={() => setDraft(null)}
      >
        취소
      </button>
    </form>
  );
}
