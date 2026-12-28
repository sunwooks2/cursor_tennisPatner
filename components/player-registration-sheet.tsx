"use client";

import { useEffect, useState } from "react";
import { ClubFace } from "@/components/club/club-face";
import { buildNameIndex, nameKey, type ClubPlayer, type Gender } from "@/lib/club";
import { fetchClubPlayers, readKnownClubs, rememberClub, type KnownClub } from "@/lib/club-api";
import {
  applyRegistrationFields,
  buildRegistrationFields,
  type RegistrationField,
} from "@/lib/roster";
import type { ScheduleInput } from "@/lib/types";

interface PlayerRegistrationSheetProps {
  open: boolean;
  input: ScheduleInput;
  saving: boolean;
  onClose: () => void;
  /** clubId가 있으면 이 대진을 그 클럽 기록에 쌓음 */
  onSave: (nextInput: ScheduleInput, clubId: string | null) => Promise<void>;
}

/** 이만큼 등록 선수가 있으면 우리 클럽 모임으로 보고 기록 쌓기를 켜 둠 */
export const MIN_CLUB_PLAYERS = 4;

/** 칸 id: free-m-0, teamA-f-1 */
const genderOf = (field: RegistrationField): Gender => (field.id.split("-")[1] === "m" ? "M" : "F");

export function countClubPlayers(fields: RegistrationField[], players: ClubPlayer[]): number {
  const index = buildNameIndex(players);
  return new Set(fields.map((f) => index.get(nameKey(f.value.trim(), genderOf(f)))).filter(Boolean)).size;
}

export function PlayerRegistrationSheet({
  open,
  input,
  saving,
  onClose,
  onSave,
}: PlayerRegistrationSheetProps) {
  const [fields, setFields] = useState<RegistrationField[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [club, setClub] = useState<KnownClub | null>(null);
  /** 직접 켜거나 껐으면 그 값, 아니면 등록 선수 수로 정함 */
  const [linkChoice, setLinkChoice] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    const known = readKnownClubs()[0] ?? null;
    setClub(known);
    setLinkChoice(null);
    if (!known) return;
    let cancelled = false;
    // 다른 기기에서 새로 등록한 선수도 보이게 함
    fetchClubPlayers(known.id).then(
      (latest) => {
        if (cancelled) return;
        rememberClub(latest);
        setClub(latest);
      },
      () => {}
    );
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setFields(buildRegistrationFields(input));
    setError(null);
  }, [open, input]);

  if (!open) return null;

  const linked =
    club !== null && (linkChoice ?? countClubPlayers(fields, club.players) >= MIN_CLUB_PLAYERS);

  const setValue = (id: string, value: string) =>
    setFields((prev) => prev.map((item) => (item.id === id ? { ...item, value } : item)));
  const fieldOf = (player: ClubPlayer) =>
    fields.find((f) => f.value.trim() === player.name && genderOf(f) === player.gender);
  const emptyFor = (gender: Gender) => fields.find((f) => !f.value.trim() && genderOf(f) === gender);
  const pickable = club?.players.filter((p) => fields.some((f) => genderOf(f) === p.gender)) ?? [];

  const handleSave = async () => {
    setError(null);
    try {
      const nextInput = applyRegistrationFields(input, fields);
      await onSave(nextInput, linked && club ? club.id : null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다.");
    }
  };

  return (
    <div className="score-sheet-root" role="presentation" onClick={onClose}>
      <div
        className="score-sheet-panel player-registration-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="player-registration-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="score-sheet-handle" aria-hidden />
        <div className="score-sheet-header">
          <p id="player-registration-title" className="m-0 text-sm font-semibold text-[var(--muted)]">
            선수등록
          </p>
        </div>

        <p className="player-registration-hint m-0 mt-2 text-xs text-[var(--muted)]">
          슬롯 번호 옆에 실제 이름을 입력하세요. 저장하면 대진표에 반영됩니다.
        </p>

        {club && pickable.length > 0 && (
          <div className="club-pick">
            <p>{club.name} 선수를 눌러 빈칸을 채워보세요</p>
            <div className="club-pick__chips">
              {pickable.map((player) => {
                const field = fieldOf(player);
                const empty = emptyFor(player.gender);
                return (
                  <button
                    key={player.id}
                    type="button"
                    aria-pressed={Boolean(field)}
                    disabled={!field && !empty}
                    onClick={() => (field ? setValue(field.id, "") : empty && setValue(empty.id, player.name))}
                  >
                    <ClubFace face={player.face} />
                    {player.name}
                  </button>
                );
              })}
            </div>
            <label>
              <input type="checkbox" checked={linked} onChange={(e) => setLinkChoice(e.target.checked)} />
              이 대진을 클럽 기록에 쌓기
            </label>
          </div>
        )}

        <div className="player-registration-list mt-3">
          {fields.map((field) => (
            <label key={field.id} className="player-registration-row">
              <span className="player-registration-slot">{field.label}</span>
              <input
                type="text"
                value={field.value}
                onChange={(e) => setValue(field.id, e.target.value)}
                placeholder="이름 입력"
                className="player-registration-input"
              />
            </label>
          ))}
        </div>

        {error && <p className="m-0 mt-3 text-sm text-[#c0392b]">{error}</p>}

        <div className="score-sheet-actions mt-4">
          <button
            type="button"
            className="score-sheet-action-btn score-sheet-action-btn--secondary"
            onClick={onClose}
            disabled={saving}
          >
            취소
          </button>
          <button
            type="button"
            className="score-sheet-action-btn score-sheet-action-btn--primary"
            onClick={() => void handleSave()}
            disabled={saving}
          >
            {saving ? "저장 중…" : "저장"}
          </button>
        </div>
      </div>
    </div>
  );
}
