import type { GeneratedSchedule } from "@/lib/types";

/** 선수별로 쉬지 않고 이어 뛰는 최대 경기 수와 경기 사이 최대 휴식(시간대 수) */
function measureFlow(generated: GeneratedSchedule): Map<string, { run: number; rest: number }> {
  const slotIndex = new Map(generated.slots.map((slot, i) => [slot, i]));
  const played = new Map<string, number[]>();
  for (const match of generated.schedule) {
    if (match.empty || !match.teamA || !match.teamB) continue;
    for (const player of [...match.teamA, ...match.teamB]) {
      if (!player.trim()) continue;
      const list = played.get(player) ?? [];
      list.push(slotIndex.get(match.time) ?? 0);
      played.set(player, list);
    }
  }
  const flow = new Map<string, { run: number; rest: number }>();
  for (const [player, slots] of played) {
    slots.sort((a, b) => a - b);
    let current = 1;
    let run = 1;
    let rest = 0;
    for (let i = 1; i < slots.length; i += 1) {
      const gap = slots[i] - slots[i - 1];
      current = gap === 1 ? current + 1 : 1;
      run = Math.max(run, current);
      rest = Math.max(rest, gap - 1);
    }
    flow.set(player, { run, rest });
  }
  return flow;
}

/** 낮을수록 공평함: 경기 수 차이 > 같은 페어 반복 > 같은 상대 반복·연속 출전·긴 휴식 */
export function scoreFairness(generated: GeneratedSchedule): number {
  const { playerStats } = generated;
  const counts = playerStats.map((stat) => stat.totalMatches);
  const spread = counts.length ? Math.max(...counts) - Math.min(...counts) : 0;
  const repeats = (pick: (stat: (typeof playerStats)[number]) => Record<string, number>) =>
    playerStats.reduce(
      (sum, stat) => sum + Object.values(pick(stat)).reduce((n, count) => n + (count - 1) ** 2, 0),
      0
    );
  let flowPenalty = 0;
  for (const { run, rest } of measureFlow(generated).values()) {
    flowPenalty += Math.max(0, run - 2) ** 2 + Math.max(0, rest - 1) ** 2;
  }
  return (
    spread * 1000 + repeats((stat) => stat.partners) * 6 + repeats((stat) => stat.opponents) * 1.5 + flowPenalty * 2
  );
}

const MIN_WARN_RUN = 4;
/** 가운데 사람보다 이만큼 더 이어 뛰면 유난히 몰린 것으로 봄 */
const WARN_GAP = 2;

/** 다른 사람보다 유난히 길게 이어 뛰는 선수들. 인원이 적어 모두 비슷하게 이어 뛰면 알리지 않음 */
export function findLongRuns(generated: GeneratedSchedule): { run: number; players: string[] } | null {
  const flow = [...measureFlow(generated)];
  if (flow.length === 0) return null;
  const runs = flow.map(([, { run }]) => run).sort((a, b) => a - b);
  const longest = runs[runs.length - 1];
  const middle = runs[Math.floor((runs.length - 1) / 2)];
  if (longest < MIN_WARN_RUN || longest < middle + WARN_GAP) return null;
  return { run: longest, players: flow.filter(([, { run }]) => run === longest).map(([player]) => player) };
}

export interface FairestResult {
  seed: number;
  score: number;
  tried: number;
}

const MAX_CANDIDATES = 200;
const BUDGET_MS = 4_000;
/** 시간이 넘어도 최소한 이만큼은 비교 */
const MIN_CANDIDATES = 3;

/** 여러 대진을 만들어 가장 공평한 것을 고름. 오래 걸릴 수 있어 fair-worker에서 실행 */
export function findFairestSeed(
  generate: (seed: number) => GeneratedSchedule,
  firstSeed: number
): FairestResult {
  const startedAt = Date.now();
  let best = { seed: firstSeed, score: Infinity };
  let tried = 0;
  while (tried < MAX_CANDIDATES && (tried < MIN_CANDIDATES || Date.now() - startedAt < BUDGET_MS)) {
    const seed = firstSeed + tried;
    const score = scoreFairness(generate(seed));
    if (score < best.score) best = { seed, score };
    tried += 1;
  }
  return { ...best, tried };
}
