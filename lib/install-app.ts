/** 크롬 계열 브라우저가 설치할 수 있을 때 보내는 이벤트 */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __installPrompt?: InstallPromptEvent | null;
  }
}

export const INSTALL_READY_EVENT = "install-prompt-ready";

/** 화면이 뜨기 전에 이벤트가 먼저 올 수 있어, layout에서 바로 실행해 보관해 둠 */
export const INSTALL_CAPTURE_SCRIPT = `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e;window.dispatchEvent(new Event("${INSTALL_READY_EVENT}"))});`;

/**
 * 카카오톡 안에서 열리면 기본 브라우저로 바로 넘김.
 * 읽는 도중에 넘기면 못 넘어갔을 때 빈 화면이 남으므로, 화면을 다 불러온 뒤에 넘김.
 * 창마다 한 번만 시도해서, 안 넘어가거나 카카오톡으로 돌아온 경우엔 그대로 쓸 수 있음.
 */
export const KAKAO_ESCAPE_SCRIPT = `try{if(/KAKAOTALK/i.test(navigator.userAgent)&&/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)&&!sessionStorage.getItem("kakao-escaped")){sessionStorage.setItem("kakao-escaped","1");var u=location.href;window.addEventListener("load",function(){setTimeout(function(){location.href="kakaotalk://web/openExternal?url="+encodeURIComponent(u)},0)})}}catch(e){}`;

export type InstallEnvironment =
  | "installed"
  /** 카카오톡 안: 외부 브라우저로 꺼낼 수 있음 */
  | "kakao-ios"
  | "kakao-android"
  /** 네이버·인스타그램 등: 직접 외부 브라우저로 열어야 함 */
  | "in-app"
  | "ios-safari"
  | "ios-other"
  | "samsung"
  | "android"
  | "desktop";

export function detectInstallEnvironment(): InstallEnvironment {
  const ua = navigator.userAgent;
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";

  // 아이패드는 맥으로 표시되므로 터치 여부로 구분
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  if (/KAKAOTALK/i.test(ua) && (ios || android)) return ios ? "kakao-ios" : "kakao-android";
  if ((ios || android) && /NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|; wv\)/i.test(ua)) return "in-app";
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS|Whale/i.test(ua) ? "ios-other" : "ios-safari";
  if (android) return /SamsungBrowser/i.test(ua) ? "samsung" : "android";
  return "desktop";
}

const GUIDE_PARAM = "install";

/** 카카오톡에서 기본 브라우저로 같은 화면을 열고, 열리면 안내를 이어서 보여줌 */
export function openOutsideKakao(): void {
  const url = new URL(window.location.href);
  url.searchParams.set(GUIDE_PARAM, "1");
  window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(url.toString())}`;
}

/** 카카오톡에서 넘어온 화면인지 확인하고, 공유 링크에 남지 않게 주소에서 지움 */
export function consumeGuideParam(): boolean {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(GUIDE_PARAM)) return false;
  url.searchParams.delete(GUIDE_PARAM);
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  return true;
}
