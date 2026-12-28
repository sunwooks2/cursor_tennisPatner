"use client";

import { FormEvent, useEffect, useState } from "react";
import { ClubFace } from "@/components/club/club-face";
import { ClubSheet } from "@/components/club/club-sheet";
import { CLUB_NAME_MAX } from "@/lib/club";
import { createClub, findClubId, readKnownClubs, rememberClub, type KnownClub } from "@/lib/club-api";
import { trackEvent } from "@/lib/track-event";

/** 첫 화면의 클럽 입구. 이 기기에서 연 클럽이 있으면 바로 열고, 없으면 만들기 */
export function ClubHomeCard() {
  const [club, setClub] = useState<KnownClub | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => setClub(readKnownClubs()[0] ?? null), []);

  const content = (
    <>
      <span className="home-card__faces" aria-hidden>
        <ClubFace face={2} />
        <ClubFace face={1} />
      </span>
      <span>
        <strong>{club?.name ?? "우리 클럽"}</strong>
        <small>승률·벌금·케미</small>
      </span>
    </>
  );

  return (
    <>
      {club ? (
        <a href={`/club/${club.id}`} className="home-card home-card--club">
          {content}
        </a>
      ) : (
        <button type="button" className="home-card home-card--club" onClick={() => setOpen(true)}>
          {content}
        </button>
      )}
      {open && <StartClubSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function StartClubSheet({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linkedId = findClubId(value);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (linkedId) {
      window.location.assign(`/club/${linkedId}`);
      return;
    }
    if (value.trim().length > CLUB_NAME_MAX) {
      setError(`클럽 이름은 ${CLUB_NAME_MAX}자까지예요.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const club = await createClub(value);
      rememberClub(club);
      trackEvent("클럽 만들기");
      window.location.assign(`/club/${club.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "클럽을 만들지 못했어요.");
      setBusy(false);
    }
  };

  return (
    <ClubSheet
      title="우리 클럽 만들기"
      description="칠수록 선수마다 승률, 벌금, 환상의 페어가 쌓여요."
      busy={busy}
      error={error}
      onClose={onClose}
    >
      <form onSubmit={submit} className="club-form">
        <label>
          <span>클럽 이름</span>
          <input required value={value} onChange={(e) => setValue(e.target.value)} placeholder="예) 스매시 클럽" />
        </label>
        <button type="submit" disabled={busy} className="score-sheet-action-btn score-sheet-action-btn--primary">
          {busy ? "만드는 중" : linkedId ? "클럽 열기" : "클럽 만들기"}
        </button>
        <p className="club-note club-note--center">이미 클럽이 있으면 이름 대신 클럽 링크를 붙여넣어 주세요.</p>
      </form>
    </ClubSheet>
  );
}
