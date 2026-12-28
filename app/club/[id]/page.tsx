import type { Metadata } from "next";
import { ClubPage } from "@/components/club/club-page";

export const metadata: Metadata = {
  title: "우리 클럽",
  // 링크를 받은 사람만 보는 화면이라 검색에 나오지 않게 함
  robots: { index: false, follow: false },
  openGraph: {
    title: "🎾 우리 클럽 선수 기록",
    description: "승률, 벌금, 환상의 페어까지 한눈에!",
    locale: "ko_KR",
    type: "website",
  },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ClubPage id={(await params).id} />;
}
