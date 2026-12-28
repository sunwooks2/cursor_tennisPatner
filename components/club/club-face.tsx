import { getBallFace } from "@/lib/title-art";

export function ClubFace({ face, className = "" }: { face: number; className?: string }) {
  return (
    <svg
      viewBox="67 50 136 136"
      aria-hidden
      className={`club-face ${className}`}
      dangerouslySetInnerHTML={{ __html: getBallFace(face) }}
    />
  );
}
