export const MAX_BRACKET_TITLE_LENGTH = 30;

/** 대진 이름 정리. 문자열이 아니면 undefined(정한 적 없음), 빈 문자열은 "이름을 지움" */
export function normalizeBracketTitle(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_BRACKET_TITLE_LENGTH);
}
