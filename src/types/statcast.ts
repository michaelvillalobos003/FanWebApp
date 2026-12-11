export type PlayerRole = 'Hitter' | 'Pitcher' | 'Two-Way';
export type PlayerCategoryFilter = 'All' | 'Hitters' | 'Pitchers' | 'Two-Way';
export type PlayerSortOption =
  | 'ops'
  | 'avg'
  | 'homeRuns'
  | 'rbi'
  | 'stolenBases'
  | 'era'
  | 'whip'
  | 'strikeouts'
  | 'kPer9'
  | 'saves'
  | 'exitVelo'
  | 'fastballMph'
  | 'name';

export type AppView = 'clubhouse' | 'players' | 'profile' | 'matchup' | 'watchlist';

export interface Player {
  id: string;
  mlbId: number;
  name: string;
  team: string;
  teamId?: number;
  teamName?: string;
  headshotUrl?: string;
  position: string;
  jersey: number;
  role: PlayerRole;
  // Bio & official MLB metadata
  age?: number;
  batSide?: string;
  pitchHand?: string;
  height?: string;
  weight?: number;
  birthCountry?: string;
  mlbDebutDate?: string;
  // Official MLB Hitting stats
  gamesPlayed?: number;
  atBats?: number;
  hits?: number;
  runs?: number;
  doubles?: number;
  triples?: number;
  walks?: number;
  strikeoutsHitting?: number;
  avg?: number;
  obp?: number;
  slg?: number;
  ops?: number;
  homeRuns?: number;
  rbi?: number;
  stolenBases?: number;
  // Curated Statcast Hitting metrics
  exitVelo?: number;
  barrelPct?: number;
  hardHitPct?: number;
  sprintSpeed?: number;
  // Official MLB Pitching stats
  era?: number;
  whip?: number;
  wins?: number;
  losses?: number;
  saves?: number;
  strikeouts?: number;
  walksPitching?: number;
  hitsAllowed?: number;
  homeRunsAllowed?: number;
  gamesStarted?: number;
  inningsPitched?: string;
  inningsPitchedNum?: number;
  kPer9?: number;
  // Curated Statcast Pitching metrics
  fastballMph?: number;
  spinRate?: number;
  whiffPct?: number;
  // Directory & media
  tags: string[];
  youtubeId?: string;
  youtubeTitle?: string;
  isFeatured?: boolean;
}

export interface PlayerSeasonRow {
  season: string;
  team: string;
  games: number;
  // Hitting
  ab?: number;
  hits?: number;
  hr?: number;
  rbi?: number;
  sb?: number;
  avg?: string;
  obp?: string;
  slg?: string;
  ops?: string;
  // Pitching
  wins?: number;
  losses?: number;
  era?: string;
  whip?: string;
  ip?: string;
  so?: number;
  bb?: number;
  sv?: number;
}

export interface PlayerSplitRow {
  label: string;
  games?: number;
  ab?: number;
  hr?: number;
  rbi?: number;
  avg?: string;
  obp?: string;
  slg?: string;
  ops?: string;
  era?: string;
  whip?: string;
  ip?: string;
  so?: number;
  oppAvg?: string;
}

export interface PlayerDetailData {
  mlbId: number;
  birthCity?: string;
  birthStateProvince?: string;
  birthCountry?: string;
  draftYear?: number;
  nickName?: string;
  hittingCareer?: PlayerSeasonRow | null;
  pitchingCareer?: PlayerSeasonRow | null;
  hittingSeasons: PlayerSeasonRow[];
  pitchingSeasons: PlayerSeasonRow[];
  hittingSplits: PlayerSplitRow[];
  pitchingSplits: PlayerSplitRow[];
}

export interface ScoutingNote {
  id: string;
  userId: string;
  playerId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScoutUser {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
  emailVerified?: boolean;
  photoURL?: string;
}

export interface TriviaQuestion {
  id: string;
  question: string;
  choices: string[];
  correctIndex: number;
  fact: string;
}

export interface TeamStandingRow {
  teamId: number;
  teamAbbr: string;
  teamName: string;
  wins: number;
  losses: number;
  pct: string;
  gb: string;
  streak: string;
  lastTen: string;
  runDiff: number;
  divisionRank: number;
}

export interface DivisionStandings {
  divisionId: number;
  divisionName: string;
  league: 'AL' | 'NL';
  teams: TeamStandingRow[];
}

export interface MlbGameTeamSide {
  teamId: number;
  abbr: string;
  name: string;
  score?: number;
  hits?: number;
  errors?: number;
  isWinner?: boolean;
}

export interface MlbGameSummary {
  gamePk: number;
  gameDate: string;
  seriesDescription: string;
  statusText: string;
  isLive: boolean;
  away: MlbGameTeamSide;
  home: MlbGameTeamSide;
}
