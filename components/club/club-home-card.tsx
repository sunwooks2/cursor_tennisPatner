import { ClubFace } from "@/components/club/club-face";
import { CLUB_NAME } from "@/lib/club";

/** 첫 화면의 멤버 기록 입구 */
export function ClubHomeCard() {
  return (
    <a href="/members" className="home-card home-card--club">
      <span className="home-card__faces" aria-hidden>
        <ClubFace face={2} />
        <ClubFace face={1} />
      </span>
      <span>
        <strong>{CLUB_NAME}</strong>
        <small>보러가기</small>
      </span>
    </a>
  );
}
