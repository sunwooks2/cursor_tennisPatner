"use client";

import { useState } from "react";
import { ClubSheet } from "@/components/club/club-sheet";
import { unlockWithPin } from "@/lib/club-api";

const PIN_LENGTH = 4;

/** 네 자리를 다 누르면 바로 확인 */
export function PinSheet({ onUnlocked, onClose }: { onUnlocked: () => void; onClose: () => void }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const change = async (value: string) => {
    const next = value.replace(/\D/g, "").slice(0, PIN_LENGTH);
    setPin(next);
    setError(null);
    if (next.length < PIN_LENGTH || busy) return;
    setBusy(true);
    try {
      await unlockWithPin(next);
      onUnlocked();
    } catch (err) {
      setError(err instanceof Error ? err.message : "확인하지 못했어요.");
      setPin("");
      setBusy(false);
    }
  };

  return (
    <ClubSheet
      title="비밀번호 네 자리"
      description="한 번 입력하면 이 기기에서는 다시 묻지 않아요."
      busy={busy}
      error={error}
      onClose={onClose}
    >
      <label className="pin-input">
        <input
          autoFocus
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label="비밀번호 네 자리"
          value={pin}
          readOnly={busy}
          onChange={(e) => void change(e.target.value)}
        />
        <span aria-hidden>
          {Array.from({ length: PIN_LENGTH }, (_, i) => (
            <i key={i} data-filled={i < pin.length || undefined} data-next={i === pin.length || undefined} />
          ))}
        </span>
      </label>
      {busy && (
        <p role="status" className="club-note club-note--center">
          확인하는 중
        </p>
      )}
    </ClubSheet>
  );
}
