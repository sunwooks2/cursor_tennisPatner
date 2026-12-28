export const MATCH_REQUEST_HASH = "#match";
export const NEGOTIABLE = "협의";

/** 비워두면 "협의"로 받는 항목 */
export const NEGOTIABLE_FIELDS = [
  { key: "date", label: "날짜", placeholder: "예) 1월 둘째 주 토요일 오전", maxLength: 60 },
  { key: "place", label: "장소", placeholder: "예) 시민공원 테니스장", maxLength: 60 },
  { key: "people", label: "인원", placeholder: "예) 남 4명, 여 4명", maxLength: 60 },
] as const;

export const TEAM_MAX_LENGTH = 30;
export const CONTACT_MAX_LENGTH = 60;
export const MESSAGE_MAX_LENGTH = 200;

export interface MatchRequest {
  team: string;
  contact: string;
  date: string;
  place: string;
  people: string;
  message: string;
}

const clean = (value: unknown): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

/** 01012345678 처럼 숫자만 적으면 시트에서 앞자리 0이 사라져 하이픈을 넣음 */
const formatContact = (value: string): string =>
  value.replace(/^(01\d)(\d{3,4})(\d{4})$/, "$1-$2-$3");

export function parseMatchRequest(
  body: Record<string, unknown>
): { request: MatchRequest } | { error: string } {
  const request: MatchRequest = {
    team: clean(body.team),
    contact: formatContact(clean(body.contact)),
    date: clean(body.date) || NEGOTIABLE,
    place: clean(body.place) || NEGOTIABLE,
    people: clean(body.people) || NEGOTIABLE,
    message: clean(body.message),
  };

  if (!request.team) return { error: "팀 이름을 입력해주세요." };
  if (!request.contact) return { error: "답장 받을 연락처를 입력해주세요." };
  if (
    request.team.length > TEAM_MAX_LENGTH ||
    request.contact.length > CONTACT_MAX_LENGTH ||
    request.message.length > MESSAGE_MAX_LENGTH ||
    NEGOTIABLE_FIELDS.some(({ key, maxLength }) => request[key].length > maxLength)
  ) {
    return { error: "입력한 내용이 너무 길어요." };
  }
  return { request };
}

/** 전용 시트가 없는 스크립트에서도 의견 시트 한 줄로 읽을 수 있게 요약 */
export function summarizeMatchRequest(request: MatchRequest): string {
  return [
    `팀: ${request.team}`,
    `날짜: ${request.date}`,
    `장소: ${request.place}`,
    `인원: ${request.people}`,
    ...(request.message ? [`한마디: ${request.message}`] : []),
  ].join(" / ");
}

/** 시트가 수식으로 읽을 수 있는 글자로 시작하면 글자로만 저장되게 함 */
export const asSheetText = (value: string): string => (/^[=+\-@']/.test(value) ? `'${value}` : value);
