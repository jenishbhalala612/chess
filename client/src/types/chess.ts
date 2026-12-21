export type PieceColor = 'w' | 'b';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type SidePreference = 'white' | 'black' | 'random';
export type GameMode =
  | 'hub'
  | 'local'
  | 'bot'
  | 'online'
  | 'ranked'
  | 'puzzles'
  | 'spectate'
  | 'leaderboard'
  | 'fog'
  | 'fourplayer'
  | 'profile'
  | 'replay'
  | 'review';

export type RatingCategory =
  | 'bullet'
  | 'blitz'
  | 'rapid'
  | 'puzzle'
  | 'fog'
  | '4player';

export interface UserRatingDoc {
  user_id: string;
  username: string;
  category: RatingCategory;
  rating: number;
  rd: number;
  volatility: number;
  games_played: number;
  updated_at: string;
}

export interface RatingHistoryDoc {
  user_id: string;
  category: RatingCategory;
  rating: number;
  recorded_at: string;
}

export interface PuzzleItem {
  id: string;
  title: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
}

export interface LiveGameSummary {
  roomId: string;
  whiteName: string;
  blackName: string;
  timeControl: TimeControl | null;
  isRanked: boolean;
  movesCount: number;
}

export type GameStatus =
  | 'waiting'
  | 'playing'
  | 'checkmate'
  | 'stalemate'
  | 'draw_repetition'
  | 'draw_insufficient'
  | 'draw_50_move'
  | 'draw_agreement'
  | 'resigned'
  | 'timeout'
  | 'abandoned'
  | 'aborted';

export interface TimeControl {
  initialMs: number;
  incrementMs: number;
}

export interface TimeControlPreset {
  id: string;
  label: string;
  category: 'Untimed' | 'Bullet' | 'Blitz' | 'Rapid';
  timeControl: TimeControl | null;
}

export interface LocalGameState {
  fen: string;
  pgn: string;
  turn: PieceColor;
  status: GameStatus;
  winner: PieceColor | 'draw' | null;
  lastMove: { from: string; to: string } | null;
  orientation: 'white' | 'black';
  autoFlip: boolean;
  timeControl: TimeControl | null;
  clocks: { w: number; b: number };
}

export interface BoardTheme {
  id: string;
  name: string;
  lightSquare: string;
  darkSquare: string;
  lastMoveLight: string;
  lastMoveDark: string;
}

export interface MoveRow {
  moveNumber: number;
  white?: string;
  black?: string;
}

export interface MaterialSummary {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  whiteAdvantage: number;
  blackAdvantage: number;
}

export interface StoredSettings {
  themeId: string;
  muted: boolean;
}

export interface BotLevelConfig {
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  skillLevel: number;
  depth: number;
}

export const BOT_LEVELS: BotLevelConfig[] = [
  { level: 1, label: 'Beginner', skillLevel: 1, depth: 2 },
  { level: 2, label: 'Casual', skillLevel: 5, depth: 5 },
  { level: 3, label: 'Intermediate', skillLevel: 10, depth: 8 },
  { level: 4, label: 'Advanced', skillLevel: 15, depth: 12 },
  { level: 5, label: 'Master', skillLevel: 20, depth: 15 },
];

export interface ChatMessage {
  sender: string;
  message: string;
  timestamp: number;
}

export interface OnlineRoomPlayers {
  w: { name: string; sessionId: string; connected: boolean } | null;
  b: { name: string; sessionId: string; connected: boolean } | null;
}

export interface SavedGameRecord {
  id: string;
  white_player_id: string | null;
  black_player_id: string | null;
  white_name: string;
  black_name: string;
  mode: 'online_friend' | 'bot';
  time_control: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  termination: string;
  pgn: string;
  final_fen: string;
  created_at: string;
}

export interface ProfileRecord {
  id: string;
  username: string;
  avatar_url: string | null;
  wins: number;
  losses: number;
  draws: number;
  created_at: string;
}

export interface AuthUser {
  id: string | null;
  sessionId: string;
  name: string;
  email?: string;
  avatarUrl?: string | null;
  isGuest: boolean;
}
