import { buildNameIndex, nameKey, type Club, type ClubPlayer, type ClubResults, type Gender } from "@/lib/club";
import type { MatchType } from "@/lib/types";

/** 승률 순위에 들어가는 최소 경기 수 */
export const MIN_RANKED = 10;
/** 페어·상대 기록을 보여주는 최소 경기 수 */
export const MIN_TOGETHER = 3;

export interface WinRecord {
  played: number;
  wins: number;
  losses: number;
}

export interface Relation extends WinRecord {
  player: ClubPlayer;
}

export type Outcome = "승" | "패" | "무";

export interface PlayerClubStats extends WinRecord {
  player: ClubPlayer;
  ties: number;
  types: Record<MatchType, WinRecord>;
  /** 오래된 순 */
  outcomes: Outcome[];
  bestStreak: number;
  doubleFaults: number;
  events: number;
  /** 받은 결과 카드 id (처음 받은 순, 중복 없음) */
  titles: string[];
  partners: Relation[];
  rivals: Relation[];
}

export interface PairStats extends WinRecord {
  players: [ClubPlayer, ClubPlayer];
}

export interface ClubStats {
  players: PlayerClubStats[];
  matches: number;
  /** 올해 더블폴트 (손님 포함) */
  yearDoubleFaults: number;
  pairs: PairStats[];
  /** 선수로도 손님으로도 정하지 않은 이름 */
  unknown: Array<{ name: string; gender: Gender }>;
}

const empty = (): WinRecord => ({ played: 0, wins: 0, losses: 0 });

export const winRate = ({ played, wins }: WinRecord): number =>
  played === 0 ? 0 : Math.round((wins / played) * 100);

function add(record: WinRecord, outcome: Outcome): void {
  record.played += 1;
  if (outcome === "승") record.wins += 1;
  if (outcome === "패") record.losses += 1;
}

const rate = ({ played, wins }: WinRecord) => (played ? wins / played : 0);
export const byRate = (a: WinRecord, b: WinRecord): number => rate(b) - rate(a) || b.played - a.played;

export function computeClubStats(club: Club, results: ClubResults, year: number): ClubStats {
  const index = buildNameIndex(club.players);
  const playerOf = new Map(club.players.map((p) => [p.id, p]));
  const guests = new Set(club.guests);
  const stats = new Map(
    club.players.map((player) => [
      player.id,
      {
        player,
        ...empty(),
        ties: 0,
        types: { WD: empty(), MD: empty(), MXD: empty() } as Record<MatchType, WinRecord>,
        outcomes: [] as Outcome[],
        bestStreak: 0,
        streak: 0,
        doubleFaults: 0,
        events: 0,
        titles: [] as string[],
        partners: new Map<string, WinRecord>(),
        rivals: new Map<string, WinRecord>(),
      },
    ])
  );
  const pairs = new Map<string, WinRecord>();
  const unknown = new Map<string, { name: string; gender: Gender }>();
  let matches = 0;
  let yearDoubleFaults = 0;

  const events = [...club.events].sort((a, b) => a.date.localeCompare(b.date));
  for (const event of events) {
    const result = results[event.eid];
    if (!result) continue;
    const ids = result.names.map(([name, gender]) => {
      const key = nameKey(name, gender);
      const id = index.get(key);
      if (!id && !guests.has(key)) unknown.set(key, { name, gender });
      return id ?? null;
    });
    const idOf = (i: number) => (i < 0 ? null : ids[i]);
    const attended = new Set<string>();

    for (const match of result.matches) {
      matches += 1;
      const players = match.slice(0, 4).map(idOf);
      const [a, b] = [match[4], match[5]];
      const faults = match.slice(6);
      if (event.date.startsWith(String(year))) yearDoubleFaults += faults.reduce((sum, n) => sum + n, 0);

      players.forEach((id, i) => {
        // 한 경기에 같은 선수가 두 번 나오면 한 번만 셈
        if (!id || players.indexOf(id) !== i) return;
        const item = stats.get(id)!;
        const [own, opp] = i < 2 ? [a, b] : [b, a];
        const outcome: Outcome = own > opp ? "승" : own < opp ? "패" : "무";
        const partner = players[i ^ 1];
        const partnerIndex = match[i ^ 1];
        const partnerGender = partnerIndex >= 0 ? result.names[partnerIndex][1] : null;
        attended.add(id);
        add(item, outcome);
        if (outcome === "무") item.ties += 1;
        item.outcomes.push(outcome);
        item.streak = outcome === "승" ? item.streak + 1 : 0;
        item.bestStreak = Math.max(item.bestStreak, item.streak);
        item.doubleFaults += faults[i];
        if (partnerGender) {
          const type: MatchType =
            partnerGender !== item.player.gender ? "MXD" : item.player.gender === "M" ? "MD" : "WD";
          add(item.types[type], outcome);
        }
        const count = (map: Map<string, WinRecord>, key: string) => {
          if (!map.has(key)) map.set(key, empty());
          add(map.get(key)!, outcome);
        };
        if (partner && partner !== id) {
          count(item.partners, partner);
          if (id < partner) count(pairs, `${id}|${partner}`);
        }
        for (const rival of new Set(i < 2 ? players.slice(2) : players.slice(0, 2))) {
          if (rival && rival !== id) count(item.rivals, rival);
        }
      });
    }

    for (const id of attended) stats.get(id)!.events += 1;
    for (const [nameIndex, title] of result.titles) {
      const id = idOf(nameIndex);
      const item = id ? stats.get(id) : undefined;
      if (item && !item.titles.includes(title)) item.titles.push(title);
    }
  }

  const relations = (map: Map<string, WinRecord>): Relation[] =>
    [...map].map(([id, record]) => ({ player: playerOf.get(id)!, ...record })).sort(byRate);

  const players = [...stats.values()]
    .map(({ streak: _streak, partners, rivals, ...item }) => ({
      ...item,
      partners: relations(partners),
      rivals: relations(rivals),
    }))
    .sort((a, b) => {
      const rankedA = a.played >= MIN_RANKED;
      const rankedB = b.played >= MIN_RANKED;
      if (rankedA !== rankedB) return rankedA ? -1 : 1;
      return (
        (rankedA ? byRate(a, b) : b.played - a.played) || a.player.name.localeCompare(b.player.name, "ko")
      );
    });

  return {
    players,
    matches,
    yearDoubleFaults,
    pairs: [...pairs]
      .filter(([, record]) => record.played >= MIN_TOGETHER)
      .map(([key, record]) => {
        const [first, second] = key.split("|");
        return { players: [playerOf.get(first)!, playerOf.get(second)!] as [ClubPlayer, ClubPlayer], ...record };
      })
      .sort(byRate),
    unknown: [...unknown.values()].sort((a, b) => a.name.localeCompare(b.name, "ko")),
  };
}

export interface Chemistry {
  best?: Relation;
  /** 승률이 절반이 안 되는 짝 중 가장 낮은 사람 */
  worst?: Relation;
  /** 많이 진 상대 */
  nemesis?: Relation;
  /** 많이 이긴 상대 */
  prey?: Relation;
}

export function findChemistry(stats: PlayerClubStats): Chemistry {
  const enough = (r: Relation) => r.played >= MIN_TOGETHER;
  const partners = stats.partners.filter(enough);
  const rivals = stats.rivals.filter(enough);
  const lowest = (items: Relation[]) =>
    [...items].sort((a, b) => rate(a) - rate(b) || b.played - a.played)[0];
  return {
    best: partners.find((r) => rate(r) >= 0.5),
    worst: lowest(partners.filter((r) => r.wins < r.losses)),
    nemesis: lowest(rivals.filter((r) => r.wins < r.losses)),
    prey: rivals.find((r) => r.wins > r.losses),
  };
}
