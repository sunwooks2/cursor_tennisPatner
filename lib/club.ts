import { isBracketQuery } from "@/lib/recent-brackets";
import type { MatchType } from "@/lib/types";

export type Gender = "M" | "F";

export interface ClubPlayer {
  id: string;
  name: string;
  gender: Gender;
  /** 별명 (없으면 빈 문자열) */
  nick: string;
  /** 공 얼굴 번호 */
  face: number;
  /** 대진에서 이 선수로 볼 다른 이름 */
  aliases: string[];
}

export interface ClubEvent {
  eid: string;
  /** 대진 주소의 ? 뒤쪽 */
  q: string;
  /** YYYY-MM-DD */
  date: string;
  title: string;
  /** 경기 결과가 저장된 칸 번호 */
  page: number;
}

export interface Club {
  id: string;
  name: string;
  players: ClubPlayer[];
  events: ClubEvent[];
  /** 기록하지 않기로 한 이름 (nameKey) */
  guests: string[];
}

/** 대진 하나에서 뽑아 둔 경기 결과 */
export interface EventResult {
  /** 불러온 시각 */
  at: number;
  names: Array<[string, Gender]>;
  /** [팀A 두 명, 팀B 두 명 (names 번호, 이름 없으면 -1), 점수 A, B, 더블폴트 4칸] */
  matches: number[][];
  /** 배정된 전체 경기 수 */
  total: number;
  /** [names 번호, 결과 카드 id] */
  titles: Array<[number, string]>;
}

export type ClubResults = Record<string, EventResult>;

export type ClubOp =
  | { type: "savePlayers"; players: ClubPlayer[] }
  | { type: "removePlayer"; id: string }
  | { type: "addAliases"; aliases: Array<{ id: string; name: string }> }
  | { type: "addGuests"; guests: string[] }
  | { type: "addEvents"; events: Array<Omit<ClubEvent, "page">> }
  | { type: "setEventDate"; eid: string; date: string }
  | { type: "removeEvent"; eid: string };

export const CLUB_NAME_MAX = 20;
export const PLAYER_NAME_MAX = 12;
export const NICK_MAX = 16;
export const FACE_COUNT = 6;
export const MAX_PLAYERS = 100;
const EVENTS_PER_PAGE = 25;

export const GENDER_LABEL: Record<Gender, string> = { F: "여자", M: "남자" };

const text = (value: unknown, max: number): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

export const isClubId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{16}$/.test(value);

export const normalizeClubName = (value: unknown): string => text(value, CLUB_NAME_MAX);

const isDate = (value: unknown): value is string =>
  typeof value === "string" && /^20\d\d-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value));

/** 같은 이름이라도 남녀는 다른 사람으로 봄 */
export const nameKey = (name: string, gender: Gender): string => `${gender}:${name}`;

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function normalizePlayer(value: unknown): ClubPlayer | null {
  const raw = (value ?? {}) as Partial<ClubPlayer>;
  const name = text(raw.name, PLAYER_NAME_MAX);
  if (!name || typeof raw.id !== "string" || !/^[0-9a-z]{1,12}$/.test(raw.id)) return null;
  if (raw.gender !== "M" && raw.gender !== "F") return null;
  const face = Number(raw.face);
  return {
    id: raw.id,
    name,
    gender: raw.gender,
    nick: text(raw.nick, NICK_MAX),
    face: Number.isInteger(face) && face >= 0 && face < FACE_COUNT ? face : 0,
    aliases: [...new Set(list(raw.aliases).map((a) => text(a, 30)).filter((a) => a && a !== name))].slice(0, 10),
  };
}

function normalizeEvent(value: unknown): Omit<ClubEvent, "page"> | null {
  const raw = (value ?? {}) as Partial<ClubEvent>;
  if (typeof raw.eid !== "string" || !/^[\w-]{1,32}$/.test(raw.eid)) return null;
  if (typeof raw.q !== "string" || raw.q.length > 3000 || !isDate(raw.date)) return null;
  const params = new URLSearchParams(raw.q);
  if (!isBracketQuery(params) || params.get("eid") !== raw.eid) return null;
  return { eid: raw.eid, q: raw.q, date: raw.date, title: text(raw.title, 40) };
}

export function normalizeClub(value: unknown): Club | null {
  const raw = (value ?? {}) as Partial<Club>;
  const name = normalizeClubName(raw.name);
  if (!isClubId(raw.id) || !name) return null;
  return {
    id: raw.id,
    name,
    players: list(raw.players).map(normalizePlayer).filter((p): p is ClubPlayer => p !== null),
    events: list(raw.events).flatMap((item) => {
      const event = normalizeEvent(item);
      const page = Number((item as ClubEvent)?.page);
      return event ? [{ ...event, page: Number.isInteger(page) && page >= 0 ? page : 0 }] : [];
    }),
    guests: list(raw.guests).filter((g): g is string => typeof g === "string"),
  };
}

export function normalizeEventResult(value: unknown): EventResult | null {
  const raw = (value ?? {}) as Partial<EventResult>;
  if (!Array.isArray(raw.names) || !Array.isArray(raw.matches) || !Number.isFinite(raw.at)) return null;
  const names: Array<[string, Gender]> = raw.names.map((item) => [
    text(item?.[0], 30),
    item?.[1] === "M" ? "M" : "F",
  ]);
  const inRange = (n: unknown): n is number => Number.isInteger(n) && Number(n) >= -1 && Number(n) < names.length;
  return {
    at: Number(raw.at),
    names,
    matches: raw.matches.filter(
      (m) => Array.isArray(m) && m.length === 10 && m.every(Number.isInteger) && m.slice(0, 4).every(inRange)
    ),
    total: Number(raw.total) || 0,
    titles: list(raw.titles).filter(
      (t): t is [number, string] => Array.isArray(t) && inRange(t[0]) && t[0] >= 0 && typeof t[1] === "string"
    ),
  };
}

/** 대진에 적힌 이름 → 등록 선수. 정식 이름이 다른 이름보다 우선 */
export function buildNameIndex(players: ClubPlayer[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const { id, name, gender } of players) index.set(nameKey(name, gender), id);
  for (const { id, gender, aliases } of players) {
    for (const alias of aliases) {
      const key = nameKey(alias, gender);
      if (!index.has(key)) index.set(key, id);
    }
  }
  return index;
}

export class ClubError extends Error {}

function savePlayer(club: Club, value: unknown): Club {
  const player = normalizePlayer(value);
  if (!player) throw new ClubError("선수 이름을 확인해주세요.");
  if (club.players.some((p) => p.id !== player.id && p.gender === player.gender && p.name === player.name)) {
    throw new ClubError(`${player.name} 선수가 이미 있어요. 구분되는 이름으로 적어주세요.`);
  }
  const previous = club.players.find((p) => p.id === player.id);
  if (!previous && club.players.length >= MAX_PLAYERS) {
    throw new ClubError(`선수는 ${MAX_PLAYERS}명까지 등록할 수 있어요.`);
  }
  // 이름을 바꿔도 예전 대진 기록이 이어지게 함
  if (previous && previous.name !== player.name && !player.aliases.includes(previous.name)) {
    player.aliases.push(previous.name);
  }
  const key = nameKey(player.name, player.gender);
  return {
    ...club,
    players: previous
      ? club.players.map((p) => (p.id === player.id ? player : p))
      : [...club.players, player],
    guests: club.guests.filter((g) => g !== key),
  };
}

function addEvent(club: Club, value: unknown): Club {
  const event = normalizeEvent(value);
  if (!event) throw new ClubError("대진 링크가 올바르지 않아요.");
  const previous = club.events.find((e) => e.eid === event.eid);
  if (previous) {
    // 직접 고친 날짜는 유지
    return {
      ...club,
      events: club.events.map((e) => (e === previous ? { ...event, date: e.date, page: e.page } : e)),
    };
  }
  let page = 0;
  while (club.events.filter((e) => e.page === page).length >= EVENTS_PER_PAGE) page += 1;
  return { ...club, events: [...club.events, { ...event, page }] };
}

/** 저장된 최신 클럽에 바뀐 내용만 반영 */
export function applyClubOp(club: Club, op: ClubOp): Club {
  switch (op?.type) {
    case "savePlayers":
      return list(op.players).reduce<Club>(savePlayer, club);
    case "removePlayer":
      return { ...club, players: club.players.filter((p) => p.id !== op.id) };
    case "addAliases":
      return {
        ...club,
        players: club.players.map((player) => {
          const added = list(op.aliases)
            .map((a) => a as { id: string; name: string })
            .filter((a) => a.id === player.id)
            .map((a) => a.name);
          return added.length ? (normalizePlayer({ ...player, aliases: [...player.aliases, ...added] }) ?? player) : player;
        }),
      };
    case "addGuests": {
      const guests = list(op.guests).filter((g): g is string => typeof g === "string" && /^[MF]:.{1,30}$/.test(g));
      return { ...club, guests: [...new Set([...club.guests, ...guests])].slice(-200) };
    }
    case "addEvents":
      return list(op.events).reduce<Club>(addEvent, club);
    case "setEventDate":
      if (!isDate(op.date)) throw new ClubError("날짜를 확인해주세요.");
      return { ...club, events: club.events.map((e) => (e.eid === op.eid ? { ...e, date: op.date } : e)) };
    case "removeEvent":
      return { ...club, events: club.events.filter((e) => e.eid !== op.eid) };
    default:
      throw new ClubError("알 수 없는 요청이에요.");
  }
}

export function createPlayer(name: string, gender: Gender, face: number): ClubPlayer {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return {
    id: Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""),
    name: text(name, PLAYER_NAME_MAX),
    gender,
    nick: "",
    face: face % FACE_COUNT,
    aliases: [],
  };
}

export const TYPE_SHORT: Record<MatchType, string> = { WD: "여복", MD: "남복", MXD: "혼복" };
