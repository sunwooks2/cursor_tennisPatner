import type { Metadata } from "next";
import "./globals.css";

const SITE_NAME = "Tennis 대진/점수계산기";
const TITLE = `🎾 ${SITE_NAME}`;
const DESCRIPTION = "대진표 만들고 점수까지 한 번에";

// 공유 미리보기 이미지·아이콘은 app/opengraph-image.png, icon.svg, apple-icon.png 를 자동으로 사용
export const metadata: Metadata = {
  metadataBase: new URL("https://cursor-tennis-patner.vercel.app"),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: SITE_NAME,
    locale: "ko_KR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
