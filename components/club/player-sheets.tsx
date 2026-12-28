"use client";

import { FormEvent, useState } from "react";
import { ClubFace } from "@/components/club/club-face";
import { ClubSheet } from "@/components/club/club-sheet";
import {
  FACE_COUNT,
  GENDER_LABEL,
  NICK_MAX,
  PLAYER_NAME_MAX,
  createPlayer,
  nameKey,
  type Club,
  type ClubOp,
  type ClubPlayer,
  type Gender,
} from "@/lib/club";

type Save = (ops: ClubOp[]) => Promise<unknown>;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "저장하지 못했어요.");

/** 여러 명을 한 번에 등록 */
export function RegisterPlayersSheet({ club, onSave, onClose }: { club: Club; onSave: Save; onClose: () => void }) {
  const [names, setNames] = useState<Record<Gender, string>>({ F: "", M: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const existing = new Set(club.players.map((p) => nameKey(p.name, p.gender)));
  const fresh = (["F", "M"] as const).flatMap((gender) =>
    [...new Set(names[gender].split(/[\s,、/]+/).map((n) => n.trim()).filter(Boolean))]
      .filter((name) => !existing.has(nameKey(name, gender)))
      .map((name) => ({ name, gender }))
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || fresh.length === 0) return;
    const long = fresh.find(({ name }) => name.length > PLAYER_NAME_MAX);
    if (long) {
      setError(`이름은 ${PLAYER_NAME_MAX}자까지예요: ${long.name}`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave([
        {
          type: "savePlayers",
          players: fresh.map(({ name, gender }, i) => createPlayer(name, gender, club.players.length + i)),
        },
      ]);
      onClose();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <ClubSheet
      title="선수 추가"
      description="띄어쓰기나 쉼표로 나눠 한 번에 적어주세요."
      busy={busy}
      error={error}
      onClose={onClose}
    >
      <form onSubmit={submit} className="club-form">
        {(["F", "M"] as const).map((gender) => (
          <label key={gender}>
            <span>{GENDER_LABEL[gender]} 선수</span>
            <textarea
              rows={2}
              value={names[gender]}
              onChange={(e) => setNames((prev) => ({ ...prev, [gender]: e.target.value }))}
              placeholder={gender === "F" ? "예) 서연 지우 하은" : "예) 도윤 시우 건우"}
            />
          </label>
        ))}
        <button
          type="submit"
          disabled={busy || fresh.length === 0}
          className="score-sheet-action-btn score-sheet-action-btn--primary"
        >
          {busy ? "저장 중" : fresh.length > 0 ? `${fresh.length}명 추가하기` : "추가하기"}
        </button>
      </form>
    </ClubSheet>
  );
}

export function EditPlayerSheet({
  player,
  onSave,
  onRemoved,
  onClose,
}: {
  player: ClubPlayer;
  onSave: Save;
  onRemoved: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState(player);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (ops: ClubOp[], done: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await onSave(ops);
      done();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <ClubSheet title="선수 정보" busy={busy} error={error} onClose={onClose}>
      <form
        className="club-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void run([{ type: "savePlayers", players: [form] }], onClose);
        }}
      >
        <div role="group" aria-label="공 얼굴" className="club-face-picker">
          {Array.from({ length: FACE_COUNT }, (_, face) => (
            <button
              key={face}
              type="button"
              aria-label={`${face + 1}번 얼굴`}
              aria-pressed={form.face === face}
              onClick={() => setForm({ ...form, face })}
            >
              <ClubFace face={face} />
            </button>
          ))}
        </div>
        <label>
          <span>이름</span>
          <input
            required
            maxLength={PLAYER_NAME_MAX}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label>
          <span>별명</span>
          <input
            maxLength={NICK_MAX}
            value={form.nick}
            onChange={(e) => setForm({ ...form, nick: e.target.value })}
            placeholder="예) 네트 앞 수문장 (선택)"
          />
        </label>
        <button type="submit" disabled={busy} className="score-sheet-action-btn score-sheet-action-btn--primary">
          {busy ? "저장 중" : "저장"}
        </button>
        <button
          type="button"
          disabled={busy}
          className="club-text-btn club-text-btn--danger"
          onClick={() => {
            if (window.confirm(`${player.name} 선수를 멤버에서 뺄까요? 경기 기록은 남아 있어 다시 추가하면 돌아와요.`)) {
              void run([{ type: "removePlayer", id: player.id }], onRemoved);
            }
          }}
        >
          멤버에서 빼기
        </button>
      </form>
    </ClubSheet>
  );
}
