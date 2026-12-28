import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { TournamentGenerator } from "@/components/tournament-generator";
import { normalizeBracketTitle } from "@/lib/bracket-title";
import { SAVED_PARAM, isBracketQuery } from "@/lib/recent-brackets";
import { DESCRIPTION, SITE_NAME } from "@/lib/site";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** 링크 미리보기에 대진 이름을 보여주고, 아이폰 홈 화면 앱에는 보던 대진을 넘겨줌 */
export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string" && key !== "install") params.set(key, value);
  }

  const isApple = /iPhone|iPad|iPod|Macintosh/i.test((await headers()).get("user-agent") ?? "");
  const saved = isBracketQuery(params) ? params.toString() : params.get(SAVED_PARAM);
  const manifest =
    isApple && saved
      ? `/manifest.webmanifest?${new URLSearchParams({ [SAVED_PARAM]: saved }).toString()}`
      : "/manifest.webmanifest";

  const name = isBracketQuery(params) ? normalizeBracketTitle(params.get("name")) : undefined;
  if (!name) return { manifest };

  const title = `🎾 ${name}`;
  return {
    manifest,
    title: name,
    openGraph: {
      title,
      description: "대진표 보고 점수 입력하기",
      siteName: SITE_NAME,
      locale: "ko_KR",
      type: "website",
    },
    twitter: { card: "summary_large_image", title, description: DESCRIPTION },
  };
}

export default function HomePage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-[1120px] p-4">로딩 중...</main>}>
      <TournamentGenerator />
    </Suspense>
  );
}
