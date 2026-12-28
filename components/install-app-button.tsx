"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  INSTALL_READY_EVENT,
  consumeGuideParam,
  detectInstallEnvironment,
  openOutsideKakao,
  type InstallEnvironment,
} from "@/lib/install-app";
import { trackEvent } from "@/lib/track-event";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

const ShareIcon = (
  <Icon>
    <path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2" />
  </Icon>
);
const AddIcon = (
  <Icon>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M12 8v8M8 12h8" />
  </Icon>
);
const CheckIcon = (
  <Icon>
    <path d="M5 12l5 5 9-10" />
  </Icon>
);
const DotsIcon = (
  <Icon>
    <path d="M12 5h.01M12 12h.01M12 19h.01" strokeWidth="3" />
  </Icon>
);
const MenuIcon = (
  <Icon>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icon>
);
const OutsideIcon = (
  <Icon>
    <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />
  </Icon>
);

interface Step {
  icon: ReactNode;
  title: string;
  hint?: string;
}

const IOS_LAST_STEPS: Step[] = [
  { icon: AddIcon, title: "“홈 화면에 추가” 누르기", hint: "안 보이면 목록을 아래로 내리거나 “더 보기”를 눌러요." },
  { icon: CheckIcon, title: "오른쪽 위 “추가” 누르기", hint: "끝! 홈 화면에 테니스공이 생겨요." },
];

const GUIDES: Partial<Record<InstallEnvironment, Step[]>> = {
  "ios-safari": [
    { icon: ShareIcon, title: "화면 아래 공유 버튼 누르기", hint: "안 보이면 “⋯”을 누르고 “공유”를 눌러요." },
    ...IOS_LAST_STEPS,
  ],
  "ios-other": [
    { icon: ShareIcon, title: "주소창 옆 공유 버튼 누르기", hint: "안 보이면 메뉴에서 “공유”를 찾아요." },
    ...IOS_LAST_STEPS,
  ],
  samsung: [
    { icon: MenuIcon, title: "오른쪽 아래 메뉴 누르기" },
    { icon: AddIcon, title: "“현재 페이지 추가” 누르기" },
    { icon: CheckIcon, title: "“홈 화면” 고르고 추가" },
  ],
  android: [
    { icon: DotsIcon, title: "오른쪽 위 메뉴 누르기" },
    { icon: AddIcon, title: "“홈 화면에 추가” 누르기" },
    { icon: CheckIcon, title: "“설치” 또는 “추가” 누르기" },
  ],
  "in-app": [
    { icon: DotsIcon, title: "이 화면의 메뉴 누르기", hint: "보통 오른쪽 위나 아래에 있어요." },
    { icon: OutsideIcon, title: "“다른 브라우저로 열기” 누르기" },
    { icon: AddIcon, title: "열린 화면에서 “홈에 저장” 다시 누르기" },
  ],
};

export function InstallAppButton() {
  const [environment, setEnvironment] = useState<InstallEnvironment | null>(null);
  const [canPrompt, setCanPrompt] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const detected = detectInstallEnvironment();
    setEnvironment(detected);
    setCanPrompt(!!window.__installPrompt);
    if (consumeGuideParam() && detected !== "installed") setOpen(true);

    const onReady = () => setCanPrompt(true);
    const onInstalled = () => {
      window.__installPrompt = null;
      setCanPrompt(false);
      setOpen(false);
      setEnvironment("installed");
      trackEvent("홈에 저장 완료");
    };
    window.addEventListener(INSTALL_READY_EVENT, onReady);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener(INSTALL_READY_EVENT, onReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  // PC는 브라우저가 설치를 지원할 때만 버튼을 보여줌
  if (!environment || environment === "installed" || (environment === "desktop" && !canPrompt)) {
    return null;
  }

  const install = async () => {
    const prompt = window.__installPrompt;
    if (!prompt) {
      setOpen(true);
      return;
    }
    // 설치창은 이벤트당 한 번만 띄울 수 있음
    window.__installPrompt = null;
    setCanPrompt(false);
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === "accepted") setOpen(false);
      trackEvent("홈에 저장 설치창", { outcome });
    } catch {
      setOpen(true);
    }
  };

  const handleClick = () => {
    trackEvent("홈에 저장", { environment });
    if (canPrompt) void install();
    else setOpen(true);
  };

  const isKakao = environment === "kakao-ios" || environment === "kakao-android";
  const steps = GUIDES[environment];

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="feedback-btn flex shrink-0 items-center rounded-full border border-[var(--line)] bg-white/90 px-3 py-1.5 text-xs font-medium leading-5 text-[var(--text)]"
      >
        홈에 저장
      </button>

      {open && (
        <div className="score-sheet-root no-print" role="presentation" onClick={close}>
          <div
            className="score-sheet-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="score-sheet-handle" aria-hidden />
            <h2 id="install-title" className="m-0 text-lg font-bold leading-snug text-[var(--text)]">
              홈 화면에 저장하기
            </h2>

            {isKakao ? (
              <p className="m-0 mt-1 text-sm leading-relaxed text-[var(--text)]">
                카카오톡 안에서는 저장할 수 없어요. 아래 버튼을 누르면{" "}
                {environment === "kakao-ios" ? "사파리로" : "인터넷 앱으로"} 열리고, 거기서 이어서 알려드릴게요.
              </p>
            ) : canPrompt ? (
              <p className="m-0 mt-1 text-sm leading-relaxed text-[var(--text)]">
                아래 버튼을 누르고, 뜨는 창에서 “설치”를 한 번 더 누르면 끝이에요.
              </p>
            ) : (
              <>
                {steps && (
                  <ol className="install-steps">
                    {steps.map((step, index) => (
                      <li key={step.title}>
                        <span className="install-steps__icon">{step.icon}</span>
                        <span>
                          <strong>
                            {index + 1}. {step.title}
                          </strong>
                          {step.hint && <span className="install-steps__hint">{step.hint}</span>}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {(environment === "android" || environment === "samsung") && (
                  <p className="m-0 mt-2 text-xs text-[var(--muted)]">
                    메뉴에 없으면 이미 저장된 걸 수 있어요. 홈 화면을 확인해보세요.
                  </p>
                )}
              </>
            )}

            {isKakao && (
              <p className="m-0 mt-2 text-xs leading-relaxed text-[var(--muted)]">
                {environment === "kakao-ios"
                  ? "안 열리면 화면 아래 공유 버튼을 누르고 Safari를 골라주세요."
                  : "안 열리면 메뉴에서 “다른 브라우저로 열기”를 눌러주세요."}
              </p>
            )}

            <div className="score-sheet-actions mt-4">
              <button
                type="button"
                className="score-sheet-action-btn score-sheet-action-btn--secondary"
                onClick={close}
              >
                닫기
              </button>
              {isKakao ? (
                <button
                  type="button"
                  className="score-sheet-action-btn score-sheet-action-btn--primary"
                  onClick={() => {
                    trackEvent("홈에 저장 외부 브라우저", { environment });
                    openOutsideKakao();
                  }}
                >
                  {environment === "kakao-ios" ? "사파리로 열기" : "인터넷 앱으로 열기"}
                </button>
              ) : canPrompt ? (
                <button
                  type="button"
                  className="score-sheet-action-btn score-sheet-action-btn--primary"
                  onClick={() => void install()}
                >
                  홈 화면에 설치
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
