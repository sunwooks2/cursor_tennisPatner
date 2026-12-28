import type { Metadata } from "next";
import { ClubPage } from "@/components/club/club-page";
import { CLUB_NAME } from "@/lib/club";

export const metadata: Metadata = {
  title: CLUB_NAME,
  // 멤버 이름이 나오므로 검색에는 나오지 않게 함
  robots: { index: false, follow: false },
  openGraph: {
    title: `🎾 ${CLUB_NAME}`,
    description: "승률, 벌금, 환상의 페어까지 한눈에!",
    locale: "ko_KR",
    type: "website",
  },
};

export default function Page() {
  return <ClubPage />;
}
