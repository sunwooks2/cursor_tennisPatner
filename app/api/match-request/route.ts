import { NextResponse } from "next/server";
import { postToGoogleScript } from "@/lib/google-script-server";
import { asSheetText, parseMatchRequest, summarizeMatchRequest } from "@/lib/match-request";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;

    if (body.website) {
      return NextResponse.json({ ok: true });
    }

    const parsed = parseMatchRequest(body);
    if ("error" in parsed) {
      return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
    }

    const { request } = parsed;
    const fields = Object.fromEntries(
      Object.entries(request).map(([key, value]) => [key, asSheetText(value)])
    );

    // type·content 는 match_request 를 모르는 예전 스크립트가 의견 시트에 저장할 때 쓰임
    const result = await postToGoogleScript({
      kind: "match_request",
      ...fields,
      type: "교류전 신청",
      content: summarizeMatchRequest(request),
      pageUrl: "",
      note: "",
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: "신청을 저장하지 못했어요. 잠시 후 다시 눌러주세요." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "요청 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}
