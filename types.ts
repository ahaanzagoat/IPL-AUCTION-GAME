export enum Role {
  BATTER = 'Batter',
  BOWLER_PACE = 'Pacer',
  BOWLER_SPIN = 'Spinner',
  ALL_ROUNDER = 'All-Rounder',
  WICKET_KEEPER = 'Wicket Keeper'
}

export enum Country {
  IND = 'India',
  AUS = 'Australia',
  ENG = 'England',
  SA = 'South Africa',
  NZ = 'New Zealand',
  WI = 'West Indies',
  AFG = 'Afghanistan',
  SL = 'Sri Lanka',
  BAN = 'Bangladesh'
}

export interface PlayerStats {
  matches: number;
  runs?: number;
  wickets?: number;
  strikeRate?: number;
  economy?: number;
  average?: number;
}

export interface SeasonStats {
    playerId: string;
    runs: number;
    wickets: number;
    ballsFaced: number;
    oversBowled: number;
    runsConceded: number;
    fifties: number;
    hundreds: number;
    fourWickets: number;
    matches: number;
}

export interface Player {
  id: string;
  name: string;
  role: Role;
  country: Country;
  basePrice: number; // In Crores
  rating: number; // 0-100 hidden stat for bot logic
  imgUrl?: string;
  stats: PlayerStats;
  soldPrice?: number; // Price bought at auction
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl?: string;
  purse: number; // In Crores
  squad: Player[];
  overseasCount: number;
}

export interface Bid {
  teamId: string;
  amount: number;
}

export enum GamePhase {
  TEAM_SELECTION = 'TEAM_SELECTION',
  AUCTION = 'AUCTION',
  SQUAD_SUMMARY = 'SQUAD_SUMMARY',
  SEASON_HUB = 'SEASON_HUB',
  MATCH_SCORECARD = 'MATCH_SCORECARD',
  SEASON_END = 'SEASON_END',
  RETENTION = 'RETENTION'
}

export interface MatchResult {
    id: string;
    teamAId: string;
    teamBId: string;
    scoreA: number;
    wicketsA: number;
    oversA: number;
    scoreB: number;
    wicketsB: number;
    oversB: number;
    winnerId: string;
    momId: string; // Man of Match Player ID
    summary: string;
    playerPerformances: { playerId: string, runs: number, balls: number, wickets: number, runsConceded: number }[];
}

export interface PointsTableEntry {
    teamId: string;
    played: number;
    won: number;
    lost: number;
    tied: number;
    points: number;
    nrr: number; // Simplified NRR for simulation
}

export interface SaveData {
    year: number;
    teams: Team[];
    userTeamId: string;
    playerDatabase: Player[];
}
