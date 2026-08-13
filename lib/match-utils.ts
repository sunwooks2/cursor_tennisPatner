import type { ScheduleMatch } from "@/lib/types";

export function getAssignedPlayers(match?: ScheduleMatch): string[] {
  if (!match || match.empty || match.pending) return [];

  const players = [
    match.teamA?.[0],
    match.teamA?.[1],
    match.teamB?.[0],
    match.teamB?.[1],
  ];

  return players
    .map((player) => player?.trim() ?? "")
    .filter(Boolean);
}

export function isPendingMatch(match?: ScheduleMatch): boolean {
  if (!match || match.empty) return false;
  if (match.pending) return true;
  return getAssignedPlayers(match).length === 0;
}

export function isPlayableMatch(match?: ScheduleMatch): boolean {
  if (!match || match.empty || match.pending) return false;
  if (!match.type || !match.teamA || !match.teamB) return false;

  const players = [match.teamA[0], match.teamA[1], match.teamB[0], match.teamB[1]].map((player) =>
    player?.trim() ?? ""
  );

  if (players.some((player) => !player)) return false;
  if (new Set(players).size !== 4) return false;

  return true;
}

export function isPartialMatch(match?: ScheduleMatch): boolean {
  if (!match || match.empty) return false;
  return getAssignedPlayers(match).length > 0 && !isPlayableMatch(match);
}

export function getMatchPlayers(match: ScheduleMatch): string[] {
  if (!isPlayableMatch(match)) return [];
  return [match.teamA![0], match.teamA![1], match.teamB![0], match.teamB![1]];
}

export function getBusyPlayersAtTime(schedule: ScheduleMatch[], time: string): Set<string> {
  const busy = new Set<string>();
  for (const match of schedule) {
    if (match.time !== time) continue;
    for (const player of getAssignedPlayers(match)) {
      busy.add(player);
    }
  }
  return busy;
}
