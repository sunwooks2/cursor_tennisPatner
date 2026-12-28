import { NextResponse } from "next/server";
import { SAVED_PARAM } from "@/lib/recent-brackets";

const MAX_SAVED_LENGTH = 6_000;

/**
 * 홈 화면에 저장했을 때의 이름·아이콘·첫 화면.
 * 아이폰은 사파리와 홈 화면 앱의 저장 공간이 달라서, 보던 대진을 첫 화면 주소에 담아 넘겨줌.
 */
export function GET(req: Request) {
  const saved = new URL(req.url).searchParams.get(SAVED_PARAM);
  const startUrl =
    saved && saved.length <= MAX_SAVED_LENGTH
      ? `/?${new URLSearchParams({ [SAVED_PARAM]: saved }).toString()}`
      : "/";

  return NextResponse.json(
    {
      id: "/",
      name: "Tennis 대진/점수계산기",
      short_name: "테니스 대진표",
      description: "대진표 만들고 점수까지 한 번에",
      lang: "ko",
      start_url: startUrl,
      scope: "/",
      display: "standalone",
      background_color: "#f4f7fb",
      theme_color: "#f4f7fb",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json" } }
  );
}
