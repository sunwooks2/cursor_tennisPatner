import type { Metadata } from "next";
import { ClubPage } from "@/components/club/club-page";
import { CLUB_NAME } from "@/lib/club";

const TITLE = `🎾 ${CLUB_NAME}`;
const SUMMARY = "승률, 벌금, 환상의 페어까지 한눈에!";
// openGraph 를 따로 적으면 첫 화면의 공유 이미지가 이어지지 않아 직접 지정
const images = [{ url: "/opengraph-image.png", width: 1200, height: 630 }];

export const metadata: Metadata = {
  title: CLUB_NAME,
  description: SUMMARY,
  // 멤버 이름이 나오므로 검색에는 나오지 않게 함
  robots: { index: false, follow: false },
  openGraph: {
    title: TITLE,
    description: SUMMARY,
    images,
    locale: "ko_KR",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: SUMMARY, images },
};

export default function Page() {
  return <ClubPage />;
}
