export type PieceColor = 'w' | 'b';
export type SidePreference = 'white' | 'black' | 'random';

export interface TimeControl {
  initialMs: number;
  incrementMs: number;
}

export interface PlayerInfo {
  sessionId: string;
  userId?: string | null;
  name: string;
}

export interface SeatPlayer extends PlayerInfo {
  color: PieceColor;
  socketId: string | null;
  connected: boolean;
}

export type RoomStatus =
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

export interface RoomStatePayload {
  roomId: string;
  fen: string;
  pgn: string;
  turn: PieceColor;
  status: RoomStatus;
  winner: PieceColor | 'draw' | null;
  lastMove: { from: string; to: string } | null;
  timeControl: TimeControl | null;
  clocks: { w: number; b: number };
  players: {
    w: { name: string; sessionId: string; connected: boolean } | null;
    b: { name: string; sessionId: string; connected: boolean } | null;
  };
  pendingDrawFrom: PieceColor | null;
  rematchVotes: PieceColor[];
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
