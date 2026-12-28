import type { Metadata } from "next";
import { INSTALL_CAPTURE_SCRIPT, KAKAO_ESCAPE_SCRIPT } from "@/lib/install-app";
import { DESCRIPTION, SITE_NAME } from "@/lib/site";
import "./globals.css";

const TITLE = `🎾 ${SITE_NAME}`;

// 공유 미리보기 이미지·아이콘은 app/opengraph-image.png, icon.svg, apple-icon.png 를 자동으로 사용
export const metadata: Metadata = {
  metadataBase: new URL("https://cursor-tennis-patner.vercel.app"),
  // 탭에는 아이콘(노란 공)이 따로 나오므로 이모티콘 없이 이름만
  title: SITE_NAME,
  description: DESCRIPTION,
  // 아이폰 홈 화면에 저장했을 때의 이름
  appleWebApp: { capable: true, title: "테니스 대진표", statusBarStyle: "default" },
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
      <body>
        <script dangerouslySetInnerHTML={{ __html: KAKAO_ESCAPE_SCRIPT + INSTALL_CAPTURE_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
