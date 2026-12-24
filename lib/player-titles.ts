import { makeMatchKey, type MatchScores } from "@/lib/match-scores";
import type { ScheduleMatch } from "@/lib/types";

/**
 * 오늘의 칭호: 기록으로 받을 수 있는 칭호를 모두 뽑고, 겹치지 않으면서
 * 재미 점수(weight) 합이 가장 커지도록 한 명당 하나씩 배정.
 */
export interface PlayerTitle {
  player: string;
  id: string;
  title: string;
  /** 기록 근거 */
  fact: string;
  /** 한 줄 드립 */
  joke: string;
  matches: number;
}

interface PlayerRecord {
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  points: number;
  conceded: number;
  doubleFaults: number;
  bestMargin: number;
  worstMargin: number;
  closeWins: number;
  closeLosses: number;
  bagels: number;
  mixedWins: number;
  partners: number;
  firstResult: number;
  lastResult: number;
  /** 쉬지 않고 이어 뛴 최대 경기 수 */
  longestRun: number;
  /** 경기 사이 최대 휴식 시간대 수 */
  longestRest: number;
  playsFirstSlot: boolean;
  playsLastSlot: boolean;
}

interface TitleContext {
  matchMinutes: number;
}

interface TitleRule {
  id: string;
  title: string;
  joke: string;
  weight: number | ((r: PlayerRecord) => number);
  /** 놀리는 칭호: 스위치로 끌 수 있고, 전패한 사람에게는 주지 않음 */
  tease?: boolean;
  /** 더블폴트를 기록한 날에만 사용 */
  needsDoubleFaults?: boolean;
  when: (r: PlayerRecord) => boolean;
  /** 있으면 when을 만족하는 사람 중 이 값이 가장 큰 사람만 (동률은 모두 후보) */
  most?: (r: PlayerRecord) => number;
  fact: (r: PlayerRecord, ctx: TitleContext) => string;
}

const perMatch = (value: number, r: PlayerRecord) => (value / r.matches).toFixed(1);

const TITLE_RULES: TitleRule[] = [
  // 승패
  { id: "ace", title: "오늘 라켓에 뭐 발랐냐", joke: "도핑 검사 대신 라켓 검사 들어갑니다.", weight: 10,
    when: (r) => r.wins > 0, most: (r) => r.wins * 1e6 - r.losses * 1e4 + r.points,
    fact: (r) => `${r.wins}승 ${r.losses}패, 오늘의 최다승.` },
  { id: "undefeated", title: "지는 법을 까먹음", joke: "아는 사람은 연락 바랍니다.", weight: 9,
    when: (r) => r.losses === 0 && r.wins >= 2, fact: (r) => `${r.wins}승 무패.` },
  { id: "half", title: "반반 치킨", joke: "무 많이 주세요.", weight: 6,
    when: (r) => r.wins > 0 && r.wins === r.losses, fact: (r) => `${r.wins}승 ${r.losses}패.` },
  { id: "one", title: "한 놈만 팬다", joke: "선택과 집중의 교과서.", weight: 6,
    when: (r) => r.wins === 1 && r.losses >= 1, fact: () => "오늘의 1승, 제대로 챙김." },
  { id: "collector", title: "승무패 수집가", joke: "도감 완성을 축하합니다.", weight: 8,
    when: (r) => r.wins > 0 && r.losses > 0 && r.ties > 0, fact: () => "승, 무, 패를 하루에 다 모음." },
  { id: "peace", title: "평화주의자", joke: "우리 싸우지 말아요.", weight: 8,
    when: (r) => r.ties > 0, most: (r) => r.ties, fact: (r) => `5:5 무승부 ${r.ties}번.` },
  { id: "mixed", title: "혼복 스페셜리스트", joke: "누구랑 붙여놔도 이깁니다.", weight: 6,
    when: (r) => r.mixedWins > 0, most: (r) => r.mixedWins, fact: (r) => `혼복 ${r.mixedWins}승, 오늘의 혼복 최다승.` },
  { id: "revenge", title: "다음에 두고 보자", joke: "복수전 일정 잡는 중.", weight: 5, tease: true,
    when: (r) => r.wins === 0, fact: () => "첫 승은 다음 대회로 예약." },
  // 점수
  { id: "bagel", title: "베이글 장인", joke: "상대는 아직 배가 고픕니다.", weight: 9,
    when: (r) => r.bagels > 0, fact: (r) => `6:0 승리 ${r.bagels}번.` },
  { id: "curse", title: "5:6의 저주", joke: "실력 문제 아님. 굿이 필요함.", weight: (r) => (r.closeLosses > 1 ? 9 : 7), tease: true,
    when: (r) => r.closeLosses > 0, most: (r) => r.closeLosses, fact: (r) => `한 점 차 패배 ${r.closeLosses}번.` },
  { id: "steel", title: "심장이 강철", joke: "심박수 측정 불가.", weight: 8,
    when: (r) => r.closeWins > 0, most: (r) => r.closeWins, fact: (r) => `한 점 차 승리 ${r.closeWins}번.` },
  { id: "bulldozer", title: "불도저", joke: "지나간 자리에 공만 남음.", weight: 7,
    when: (r) => r.bestMargin >= 4, most: (r) => r.bestMargin, fact: (r) => `최대 ${r.bestMargin}점 차 승리.` },
  { id: "salt", title: "짠물 수비", joke: "점수 안 주기로 소문난 집.", weight: 7,
    when: (r) => r.conceded / r.matches < 4, most: (r) => -r.conceded / r.matches,
    fact: (r) => `경기당 ${perMatch(r.conceded, r)}점만 내줌.` },
  { id: "vending", title: "점수 자판기", joke: "누르면 나옵니다.", weight: 7,
    when: (r) => r.points > 0, most: (r) => r.points, fact: (r) => `총 ${r.points}점, 오늘의 최다 득점.` },
  { id: "coaster", title: "롤러코스터", joke: "안전바를 내려주세요.", weight: 7,
    when: (r) => r.bestMargin >= 3 && r.worstMargin <= -3,
    fact: (r) => `${r.bestMargin}점 차로 이기고 ${-r.worstMargin}점 차로 짐.` },
  { id: "steady", title: "꾸준함의 아이콘", joke: "기복이라는 단어를 모릅니다.", weight: 2,
    when: (r) => r.points / r.matches >= 3, fact: (r) => `경기당 ${perMatch(r.points, r)}점.` },
  // 더블폴트
  { id: "angel", title: "기부천사", joke: "상대팀이 감사 인사 전해달래요.", weight: 9, tease: true, needsDoubleFaults: true,
    when: (r) => r.doubleFaults >= 3, most: (r) => r.doubleFaults, fact: (r) => `더블폴트 ${r.doubleFaults}개 무상 기부.` },
  { id: "server", title: "서브 공무원", joke: "정시에, 정확히, 들어갑니다.", weight: 8, needsDoubleFaults: true,
    when: (r) => r.doubleFaults <= 1, most: (r) => -r.doubleFaults / r.matches,
    fact: (r) => `${r.matches}경기 동안 더블폴트 ${r.doubleFaults}개.` },
  { id: "greedy", title: "욕심쟁이 세컨서브", joke: "세컨도 퍼스트처럼. 후퇴는 없다.", weight: 5, tease: true, needsDoubleFaults: true,
    when: (r) => r.doubleFaults >= r.matches * 2, fact: (r) => `경기당 더블폴트 ${perMatch(r.doubleFaults, r)}개.` },
  { id: "dfwin", title: "더블폴트 해도 이김", joke: "핸디캡 주고 시작하는 편.", weight: 8, tease: true, needsDoubleFaults: true,
    when: (r) => r.doubleFaults >= r.matches && r.wins > r.losses,
    fact: (r) => `더블폴트 ${r.doubleFaults}개 하고도 ${r.wins}승.` },
  // 흐름·출전
  { id: "slowstart", title: "시동 늦게 걸림", joke: "예열이 좀 필요한 타입.", weight: 8,
    when: (r) => r.firstResult < 0 && r.lastResult > 0, fact: () => "첫 경기는 졌지만 마지막은 승리." },
  { id: "battery", title: "초반 스퍼트형", joke: "보조배터리 구합니다.", weight: 7, tease: true,
    when: (r) => r.firstResult > 0 && r.lastResult < 0, fact: () => "첫 경기 승리, 막판 방전." },
  { id: "nonstop", title: "쉬는 게 뭐죠", joke: "물은 마셨는지 확인 바람.", weight: (r) => (r.longestRun > 2 ? 6 : 3),
    when: (r) => r.longestRun >= 2, most: (r) => r.longestRun, fact: (r) => `안 쉬고 ${r.longestRun}경기 연속 출전.` },
  { id: "bench", title: "벤치 사장님", joke: "이 자리 제 겁니다.", weight: 5, tease: true,
    when: (r) => r.longestRest >= 2, most: (r) => r.longestRest,
    fact: (r, ctx) => `한 번에 ${r.longestRest * ctx.matchMinutes}분 휴식.` },
  { id: "social", title: "인싸 파트너", joke: "연락처가 부족합니다.", weight: 5,
    when: (r) => r.partners >= 3, most: (r) => r.partners, fact: (r) => `파트너 ${r.partners}명과 호흡.` },
  { id: "opener", title: "개막전의 주인공", joke: "코트는 제가 데워놨습니다.", weight: 4,
    when: (r) => r.playsFirstSlot, fact: () => "첫 타임부터 출전." },
  { id: "closer", title: "코트 마감조", joke: "불은 제가 끄고 갈게요.", weight: 4,
    when: (r) => r.playsLastSlot, fact: () => "마지막 타임까지 뜀." },
  { id: "attendance", title: "개근상", joke: "출석부에 빈칸이 없습니다.", weight: 4,
    when: () => true, most: (r) => r.matches, fact: (r) => `${r.matches}경기, 오늘의 최다 출전.` },
  // 예비: 누구나 받을 수 있어 칭호 없는 사람이 생기지 않게 함
  { id: "sweat", title: "땀은 배신 안 함", joke: "내일 근육통이 증명합니다.", weight: 1,
    when: () => true, fact: (r) => `${r.matches}경기 완주.` },
  { id: "energy", title: "코트의 활력소", joke: "이 사람 있으면 안 심심함.", weight: 1,
    when: () => true, fact: (r) => `${r.matches}경기 내내 에너지 담당.` },
  { id: "dark", title: "다크호스", joke: "다음 대회 대진표를 긴장시킴.", weight: 1,
    when: () => true, fact: () => "오늘은 전력을 숨겼음." },
  { id: "form", title: "폼은 이미 프로", joke: "사진은 무조건 잘 나옴.", weight: 1,
    when: () => true, fact: (r) => `${r.matches}경기 모두 자세 하나로 압도.` },
  { id: "manner", title: "매너 플레이어", joke: "이런 분과 또 치고 싶습니다.", weight: 1,
    when: () => true, fact: () => "나이스 샷은 상대에게도." },
  { id: "snack", title: "간식 원정대", joke: "테니스는 거들 뿐.", weight: 1,
    when: () => true, fact: (r) => `${r.matches}경기 뛰고 당 충전 완료.` },
  { id: "legend", title: "전설의 시작", joke: "이 카드, 나중에 비싸집니다.", weight: 1,
    when: () => true, fact: () => "훗날 오늘을 1화라고 부름." },
  { id: "captain", title: "파이팅 대장", joke: "옆 코트까지 들렸습니다.", weight: 1,
    when: () => true, fact: () => "목소리만큼은 우승." },
];

const LAST_RESORT = TITLE_RULES.filter((rule) => rule.weight === 1);

function buildRecords(schedule: ScheduleMatch[], matchScores: MatchScores) {
  const played = schedule.filter(
    (m) => !m.empty && m.teamA && m.teamB && matchScores[makeMatchKey(m.time, m.court)]
  );
  const slots = [...new Set(played.map((m) => m.time))].sort();
  const games = new Map<
    string,
    Array<{ slot: number; mixed: boolean; own: number; opp: number; partner: string; df: number }>
  >();

  for (const match of played) {
    const score = matchScores[makeMatchKey(match.time, match.court)];
    for (const side of ["teamA", "teamB"] as const) {
      const players = match[side]!;
      players.forEach((player, i) => {
        if (!player.trim()) return;
        const list = games.get(player) ?? [];
        list.push({
          slot: slots.indexOf(match.time),
          mixed: match.type === "MXD",
          own: side === "teamA" ? score.a : score.b,
          opp: side === "teamA" ? score.b : score.a,
          partner: players[1 - i],
          df: score.df?.[side][i] ?? 0,
        });
        games.set(player, list);
      });
    }
  }

  const records = new Map<string, PlayerRecord>();
  for (const [player, list] of games) {
    list.sort((a, b) => a.slot - b.slot);
    const margins = list.map((g) => g.own - g.opp);
    const count = (test: (margin: number, i: number) => boolean) => margins.filter(test).length;
    const sum = (pick: (g: (typeof list)[number]) => number) => list.reduce((n, g) => n + pick(g), 0);

    let run = 1;
    let longestRun = 1;
    let longestRest = 0;
    for (let i = 1; i < list.length; i += 1) {
      const gap = list[i].slot - list[i - 1].slot;
      run = gap === 1 ? run + 1 : 1;
      longestRun = Math.max(longestRun, run);
      longestRest = Math.max(longestRest, gap - 1);
    }

    records.set(player, {
      matches: list.length,
      wins: count((m) => m > 0),
      losses: count((m) => m < 0),
      ties: count((m) => m === 0),
      points: sum((g) => g.own),
      conceded: sum((g) => g.opp),
      doubleFaults: sum((g) => g.df),
      bestMargin: Math.max(...margins),
      worstMargin: Math.min(...margins),
      closeWins: count((m) => m === 1),
      closeLosses: count((m) => m === -1),
      bagels: list.filter((g) => g.own === 6 && g.opp === 0).length,
      mixedWins: count((m, i) => m > 0 && list[i].mixed),
      partners: new Set(list.map((g) => g.partner).filter((name) => name.trim())).size,
      firstResult: margins[0],
      lastResult: margins[margins.length - 1],
      longestRun,
      longestRest,
      playsFirstSlot: list[0].slot === 0,
      playsLastSlot: list[list.length - 1].slot === slots.length - 1,
    });
  }
  return records;
}

/** 헝가리안 알고리즘. cost는 행 ≤ 열이어야 하며, 행마다 배정된 열 번호를 돌려줌 */
function minCostAssignment(cost: number[][]): number[] {
  const n = cost.length;
  const m = cost[0]?.length ?? 0;
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(m + 1).fill(0);
  const rowOf = new Array<number>(m + 1).fill(0);
  const way = new Array<number>(m + 1).fill(0);

  for (let i = 1; i <= n; i += 1) {
    rowOf[0] = i;
    let col = 0;
    const minv = new Array<number>(m + 1).fill(Infinity);
    const used = new Array<boolean>(m + 1).fill(false);
    do {
      used[col] = true;
      const row = rowOf[col];
      let delta = Infinity;
      let next = 0;
      for (let j = 1; j <= m; j += 1) {
        if (used[j]) continue;
        const reduced = cost[row - 1][j - 1] - u[row] - v[j];
        if (reduced < minv[j]) {
          minv[j] = reduced;
          way[j] = col;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          next = j;
        }
      }
      for (let j = 0; j <= m; j += 1) {
        if (used[j]) {
          u[rowOf[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      col = next;
    } while (rowOf[col] !== 0);
    do {
      const prev = way[col];
      rowOf[col] = rowOf[prev];
      col = prev;
    } while (col !== 0);
  }

  const result = new Array<number>(n).fill(-1);
  for (let j = 1; j <= m; j += 1) {
    if (rowOf[j] > 0) result[rowOf[j] - 1] = j - 1;
  }
  return result;
}

const NOT_ELIGIBLE = 1000;

export function computePlayerTitles(
  schedule: ScheduleMatch[],
  matchScores: MatchScores,
  { matchMinutes, allowTease }: { matchMinutes: number; allowTease: boolean }
): Map<string, PlayerTitle> {
  const records = buildRecords(schedule, matchScores);
  // 이름순으로 고정해, 같은 점수면 누가 언제 열어도 같은 칭호가 나오게 함
  const players = [...records.keys()].sort();
  const result = new Map<string, PlayerTitle>();
  if (players.length === 0) return result;

  const hasDoubleFaults = players.some((p) => records.get(p)!.doubleFaults > 0);
  const rules = TITLE_RULES.filter(
    (rule) => (allowTease || !rule.tease) && (hasDoubleFaults || !rule.needsDoubleFaults)
  );

  const weights = rules.map((rule) => {
    const eligible = players.filter((player) => rule.when(records.get(player)!));
    const best = rule.most ? Math.max(...eligible.map((p) => rule.most!(records.get(p)!))) : null;
    return new Map(
      eligible
        .filter((p) => best === null || rule.most!(records.get(p)!) === best)
        .filter((p) => !rule.tease || records.get(p)!.losses < records.get(p)!.matches)
        .map((p) => {
          const record = records.get(p)!;
          return [p, typeof rule.weight === "function" ? rule.weight(record) : rule.weight];
        })
    );
  });

  // 칭호보다 사람이 많아도 배정되도록 빈 열을 붙임
  const cost = players.map((player) => [
    ...weights.map((w) => (w.has(player) ? -w.get(player)! : NOT_ELIGIBLE)),
    ...players.map(() => NOT_ELIGIBLE),
  ]);

  let spare = 0;
  minCostAssignment(cost).forEach((col, row) => {
    const player = players[row];
    const record = records.get(player)!;
    // 인원이 아주 많아 칭호가 동나면 예비 칭호를 돌려 씀
    const rule =
      col < rules.length && weights[col].has(player)
        ? rules[col]
        : LAST_RESORT[spare++ % LAST_RESORT.length];
    result.set(player, {
      player,
      id: rule.id,
      title: rule.title,
      fact: rule.fact(record, { matchMinutes }),
      joke: rule.joke,
      matches: record.matches,
    });
  });
  return result;
}

export const ALL_TITLES = TITLE_RULES.map(({ id, title, joke }) => ({ id, title, joke }));
