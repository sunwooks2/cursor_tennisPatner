"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { renderElementToBlob, saveOrShareImage } from "@/lib/export-image";

/** iOS 캔버스 한도(약 1,670만 픽셀)를 넘지 않게 함 */
const MAX_IMAGE_PIXELS = 12_000_000;
const MAX_PIXEL_RATIO = 3;

interface ResultImageSheetProps {
  label: string;
  alt: string;
  filename: string;
  shareTitle: string;
  shareText: string;
  shareLabel: string;
  background: string;
  /** 바뀌면 이미지를 다시 만듦 */
  renderKey: string;
  /** 세로로 긴 이미지: 미리보기 안에서 스크롤 */
  tall?: boolean;
  onClose: () => void;
  onShare: () => void;
  /** 이미지로 만들 내용 */
  children: ReactNode;
}

export function ResultImageSheet({
  label,
  alt,
  filename,
  shareTitle,
  shareText,
  shareLabel,
  background,
  renderKey,
  tall = false,
  onClose,
  onShare,
  children,
}: ResultImageSheetProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [sharing, setSharing] = useState(false);

  // 공유 버튼을 누른 뒤에 그리면 iOS에서 공유창이 막힐 수 있어 미리 이미지로 만들어 둠
  const render = useCallback(
    async (isCancelled: () => boolean) => {
      const element = stageRef.current;
      if (!element) return;
      setFailed(false);
      try {
        const area = element.offsetWidth * element.offsetHeight;
        const pixelRatio = Math.min(MAX_PIXEL_RATIO, Math.sqrt(MAX_IMAGE_PIXELS / area));
        const blob = await renderElementToBlob(element, { pixelRatio, backgroundColor: background });
        if (!isCancelled()) setImage({ blob, url: URL.createObjectURL(blob) });
      } catch {
        if (!isCancelled()) setFailed(true);
      }
    },
    [background]
  );

  useEffect(() => {
    let cancelled = false;
    setImage(null);
    void render(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [render, renderKey]);

  useEffect(() => {
    if (!image) return;
    return () => URL.revokeObjectURL(image.url);
  }, [image]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleShare = async () => {
    if (!image) return;
    onShare();
    setSharing(true);
    try {
      await saveOrShareImage(image.blob, filename, { title: shareTitle, text: shareText });
    } catch {
      alert("공유하지 못했습니다. 카드를 길게 눌러 저장해주세요.");
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="score-sheet-root" role="presentation" onClick={onClose}>
      <div
        className="score-sheet-panel title-sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="score-sheet-handle" aria-hidden />
        <div className={`title-sheet__preview ${tall && image ? "title-sheet__preview--tall" : ""}`}>
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image.url} alt={alt} />
          ) : failed ? (
            <button
              type="button"
              className="score-sheet-action-btn score-sheet-action-btn--secondary"
              onClick={() => void render(() => false)}
            >
              카드를 만들지 못했어요. 다시 시도
            </button>
          ) : (
            <span className="text-sm text-[var(--muted)]">카드 만드는 중…</span>
          )}
        </div>
        <p className="m-0 mt-2 text-center text-xs text-[var(--muted)]">
          공유가 안 되면 카드를 길게 눌러 저장하세요
        </p>
        <div className="score-sheet-actions mt-3">
          <button
            type="button"
            className="score-sheet-action-btn score-sheet-action-btn--secondary"
            onClick={onClose}
          >
            닫기
          </button>
          <button
            type="button"
            className="score-sheet-action-btn score-sheet-action-btn--primary"
            onClick={() => void handleShare()}
            disabled={!image || sharing}
          >
            {shareLabel}
          </button>
        </div>
      </div>
      <div className="title-card-stage" aria-hidden>
        <div ref={stageRef}>{children}</div>
      </div>
    </div>
  );
}
