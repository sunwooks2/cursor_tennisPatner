import type { PlayerStat } from "@/lib/types";

/** 접힌 통계 제목 옆에 보여줄 한 줄 요약. 배정된 경기가 없으면 null */
export function summarizeMatchCounts(stats: PlayerStat[]): string | null {
  const counts = stats.map((stat) => stat.totalMatches);
  const max = Math.max(0, ...counts);
  if (max === 0) return null;
  const min = Math.min(...counts);
  return min === max ? `모두 ${max}경기씩` : `${min}~${max}경기`;
}

export function summarizePairs(stats: PlayerStat[]): string | null {
  const max = Math.max(0, ...stats.flatMap((stat) => Object.values(stat.partners)));
  if (max === 0) return null;
  return max === 1 ? "겹치는 페어 없음" : `같은 페어 최대 ${max}번`;
}
