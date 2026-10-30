export type MatchType = "MD" | "WD" | "MXD";

export type ScheduleMode = "free" | "team" | "manual";

export type ManualLayout = "free" | "team";

export type CourtFilter = "ALL" | number;

export interface TeamRoster {
  name: string;
  maleCount: number;
  femaleCount: number;
  maleNames: string[];
  femaleNames: string[];
}

export interface ScheduleInput {
  mode: ScheduleMode;
  manualLayout: ManualLayout;
  maleCount: number;
  femaleCount: number;
  maleNames: string[];
  femaleNames: string[];
  teamA: TeamRoster;
  teamB: TeamRoster;
  courtCount: number;
  startTime: string;
  endTime: string;
  matchMinutes: number;
  types: MatchType[];
  /** 남복·여복·혼복 전부 선택 시 인당 최소 혼복 수. null이면 제한 없음 */
  mxdMin: number | null;
  /** 남복·여복·혼복 전부 선택 시 인당 최대 혼복 수. null이면 제한 없음 */
  mxdMax: number | null;
}

export interface TeamScheduleInfo {
  teamAName: string;
  teamBName: string;
  teamAMales: string[];
  teamAFemales: string[];
  teamBMales: string[];
  teamBFemales: string[];
  teamATotalMatches: number;
  teamBTotalMatches: number;
}

export interface ScheduleMatch {
  time: string;
  court: number;
  empty?: boolean;
  rest?: boolean;
  pending?: boolean;
  type?: MatchType;
  teamA?: [string, string];
  teamB?: [string, string];
}

export interface GeneratedSchedule {
  mode: ScheduleMode;
  manualLayout?: ManualLayout;
  slots: string[];
  totalMatches: number;
  schedule: ScheduleMatch[];
  males: string[];
  females: string[];
  playStat: { minPlay: number; maxPlay: number };
  playerStats: PlayerStat[];
  teamInfo?: TeamScheduleInfo;
}

export interface PlayerStat {
  player: string;
  totalMatches: number;
  typeCounts: Record<MatchType, number>;
  partners: Record<string, number>;
  opponents: Record<string, number>;
}
