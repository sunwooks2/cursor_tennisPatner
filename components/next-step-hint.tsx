import { getBallFace } from "@/lib/title-art";

/** 다음에 누를 버튼을 가리키는 말풍선 */
export function NextStepHint({
  id,
  className = "",
  children,
}: {
  id: string;
  className?: string;
  children: string;
}) {
  return (
    <p id={id} className={`register-hint ${className}`.trim()}>
      <svg viewBox="67 50 136 136" aria-hidden dangerouslySetInnerHTML={{ __html: getBallFace(1) }} />
      <span>{children}</span>
    </p>
  );
}
