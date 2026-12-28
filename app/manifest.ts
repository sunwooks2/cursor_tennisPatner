import type { MetadataRoute } from "next";

/** 홈 화면에 저장했을 때의 이름·아이콘·첫 화면 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Tennis 대진/점수계산기",
    short_name: "테니스 대진표",
    description: "대진표 만들고 점수까지 한 번에",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f4f7fb",
    theme_color: "#f4f7fb",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
