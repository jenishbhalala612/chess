import { Chess } from 'chess.js';
import type {
  PieceColor,
  PlayerInfo,
  RoomStatePayload,
  RoomStatus,
  SeatPlayer,
  SidePreference,
  TimeControl,
} from './types.js';
import {
  getUserRating,
  recordFairPlayFlag,
  saveCompletedGame,
  saveUserRating,
} from './storage.js';
import {
  categoryFromTimeControl,
  updateGlicko2,
  type RatingCategory,
} from './glicko2.js';
import { evaluateFairPlay, type MoveTelemetry } from './antiCheat.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GRACE_PERIOD_MS = 60_000;
const CHAT_MAX_LEN = 200;
const CHAT_WINDOW_MS = 5_000;
const CHAT_MAX_PER_WINDOW = 5;

export interface Room {
  id: string;
  chess: Chess;
  status: RoomStatus;
  winner: PieceColor | 'draw' | null;
  lastMove: { from: string; to: string } | null;
  timeControl: TimeControl | null;
  clocks: { w: number; b: number };
  lastClockUpdateAt: number | null;
  players: { w: SeatPlayer | null; b: SeatPlayer | null };
  pendingDrawFrom: PieceColor | null;
  rematchVotes: Set<PieceColor>;
  disconnectTimers: {
    w: ReturnType<typeof setTimeout> | null;
    b: ReturnType<typeof setTimeout> | null;
  };
  clockTimer: ReturnType<typeof setInterval> | null;
  chatHistoryBySocket: Map<string, number[]>;
  isRanked: boolean;
  ratingCategory: RatingCategory | null;
  telemetry: { w: MoveTelemetry[]; b: MoveTelemetry[] };
}

function generateRoomCode(existing: Map<string, Room>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function hasSufficientMatingMaterial(chess: Chess, color: PieceColor): boolean {
  let knights = 0;
  let bishops = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.color !== color || cell.type === 'k') continue;
      if (cell.type === 'p' || cell.type === 'r' || cell.type === 'q') {
        return true;
      }
      if (cell.type === 'n') knights++;
      if (cell.type === 'b') bishops++;
    }
  }
  return knights + bishops >= 2;
}

function formatTimeControlLabel(tc: TimeControl | null): string {
  if (!tc) return 'untimed';
  const mins = Math.round(tc.initialMs / 60_000);
  const inc = Math.round(tc.incrementMs / 1_000);
  return `${mins}+${inc}`;
}

function resultFromWinner(winner: PieceColor | 'draw' | null): '1-0' | '0-1' | '1/2-1/2' {
  if (winner === 'w') return '1-0';
  if (winner === 'b') return '0-1';
  return '1/2-1/2';
}

export interface RoomManagerCallbacks {
  onRoomEvent: (roomId: string, event: string, payload: unknown) => void;
  onSocketEvent: (socketId: string, event: string, payload: unknown) => void;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private socketToRoom = new Map<string, string>();
  private callbacks: RoomManagerCallbacks;
  private graceMs: number;

  constructor(callbacks: RoomManagerCallbacks, graceMs = GRACE_PERIOD_MS) {
    this.callbacks = callbacks;
    this.graceMs = graceMs;
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId.trim().toUpperCase());
  }

  listActiveRooms(): Array<{
    roomId: string;
    whiteName: string;
    blackName: string;
    timeControl: TimeControl | null;
    isRanked: boolean;
    movesCount: number;
  }> {
    const out: Array<{
      roomId: string;
      whiteName: string;
      blackName: string;
      timeControl: TimeControl | null;
      isRanked: boolean;
      movesCount: number;
    }> = [];
    for (const room of this.rooms.values()) {
      if (room.status === 'playing' && room.players.w && room.players.b) {
        out.push({
          roomId: room.id,
          whiteName: room.players.w.name,
          blackName: room.players.b.name,
          timeControl: room.timeControl,
          isRanked: room.isRanked,
          movesCount: room.chess.history().length,
        });
      }
    }
    return out;
  }

  serializeRoom(room: Room): RoomStatePayload {
    const liveClocks = this.computeLiveClocks(room);
    return {
      roomId: room.id,
      fen: room.chess.fen(),
      pgn: room.chess.pgn(),
      turn: room.chess.turn(),
      status: room.status,
      winner: room.winner,
      lastMove: room.lastMove,
      timeControl: room.timeControl,
      clocks: liveClocks,
      players: {
        w: room.players.w
          ? {
              name: room.players.w.name,
              sessionId: room.players.w.sessionId,
              connected: room.players.w.connected,
            }
          : null,
        b: room.players.b
          ? {
              name: room.players.b.name,
              sessionId: room.players.b.sessionId,
              connected: room.players.b.connected,
            }
          : null,
      },
      pendingDrawFrom: room.pendingDrawFrom,
      rematchVotes: Array.from(room.rematchVotes),
    };
  }

  createRoom(
    socketId: string,
    timeControl: TimeControl | null,
    sidePreference: SidePreference,
    playerInfo: PlayerInfo,
    isRanked = false,
  ): Room {
    const id = generateRoomCode(this.rooms);
    const chosenColor: PieceColor =
      sidePreference === 'white'
        ? 'w'
        : sidePreference === 'black'
          ? 'b'
          : Math.random() < 0.5
            ? 'w'
            : 'b';

    const initialMs = timeControl ? timeControl.initialMs : 0;
    const room: Room = {
      id,
      chess: new Chess(),
      status: 'waiting',
      winner: null,
      lastMove: null,
      timeControl,
      clocks: { w: initialMs, b: initialMs },
      lastClockUpdateAt: null,
      players: { w: null, b: null },
      pendingDrawFrom: null,
      rematchVotes: new Set(),
      disconnectTimers: { w: null, b: null },
      clockTimer: null,
      chatHistoryBySocket: new Map(),
      isRanked,
      ratingCategory: isRanked && timeControl ? categoryFromTimeControl(timeControl.initialMs) : null,
      telemetry: { w: [], b: [] },
    };

    room.players[chosenColor] = {
      ...playerInfo,
      color: chosenColor,
      socketId,
      connected: true,
    };

    this.rooms.set(id, room);
    this.socketToRoom.set(socketId, id);
    return room;
  }

  joinRoom(
    socketId: string,
    rawRoomId: string,
    playerInfo: PlayerInfo,
  ): { ok: true; room: Room } | { ok: false; error: string } {
    const room = this.getRoom(rawRoomId);
    if (!room) {
      return { ok: false, error: 'Room not found' };
    }

    // Reconnecting player by sessionId
    for (const color of ['w', 'b'] as const) {
      const seat = room.players[color];
      if (seat && seat.sessionId === playerInfo.sessionId) {
        if (seat.socketId) this.socketToRoom.delete(seat.socketId);
        seat.socketId = socketId;
        seat.connected = true;
        if (playerInfo.userId) seat.userId = playerInfo.userId;
        if (playerInfo.name) seat.name = playerInfo.name;
        this.socketToRoom.set(socketId, room.id);

        if (room.disconnectTimers[color]) {
          clearTimeout(room.disconnectTimers[color]!);
          room.disconnectTimers[color] = null;
          this.callbacks.onRoomEvent(room.id, 'opponent_reconnected', {
            color,
          });
        }

        const state = this.serializeRoom(room);
        this.callbacks.onSocketEvent(socketId, 'room_state', state);
        this.callbacks.onRoomEvent(room.id, 'room_state', state);
        return { ok: true, room };
      }
    }

    // Assign open seat
    const openColor: PieceColor | null = !room.players.w
      ? 'w'
      : !room.players.b
        ? 'b'
        : null;

    if (!openColor) {
      return { ok: false, error: 'Room is full' };
    }

    room.players[openColor] = {
      ...playerInfo,
      color: openColor,
      socketId,
      connected: true,
    };
    this.socketToRoom.set(socketId, room.id);

    if (room.players.w && room.players.b && room.status === 'waiting') {
      room.status = 'playing';
      this.startClockLoop(room);
      const state = this.serializeRoom(room);
      this.callbacks.onRoomEvent(room.id, 'room_state', state);
      this.callbacks.onRoomEvent(room.id, 'game_start', state);
    } else {
      this.callbacks.onRoomEvent(room.id, 'room_state', this.serializeRoom(room));
    }

    return { ok: true, room };
  }

  makeMove(
    socketId: string,
    rawRoomId: string,
    from: string,
    to: string,
    promotion?: string,
    clientPingMs = 0,
    blurCount = 0,
  ): boolean {
    const room = this.getRoom(rawRoomId);
    if (!room) {
      this.callbacks.onSocketEvent(socketId, 'move_rejected', {
        reason: 'Room not found',
        currentFen: '',
      });
      return false;
    }

    if (room.status !== 'playing') {
      this.callbacks.onSocketEvent(socketId, 'move_rejected', {
        reason: 'Game is not active',
        currentFen: room.chess.fen(),
      });
      return false;
    }

    const turn = room.chess.turn();
    const activeSeat = room.players[turn];
    if (!activeSeat || activeSeat.socketId !== socketId) {
      this.callbacks.onSocketEvent(socketId, 'move_rejected', {
        reason: 'Not your turn',
        currentFen: room.chess.fen(),
      });
      return false;
    }

    // Apply elapsed clock before validating move (with lag compensation capped at 300ms)
    const now = Date.now();
    const moveElapsed =
      room.lastClockUpdateAt ? Math.max(0, now - room.lastClockUpdateAt) : 0;
    const lagRefund = Math.min(300, Math.max(0, Math.round(clientPingMs / 2)));
    if (room.timeControl && room.chess.history().length > 0 && room.lastClockUpdateAt) {
      const effectiveElapsed = Math.max(0, moveElapsed - lagRefund);
      room.clocks[turn] = Math.max(0, room.clocks[turn] - effectiveElapsed);
      if (room.clocks[turn] === 0) {
        this.finishByTimeout(room, turn);
        return false;
      }
    }

    let moveResult;
    try {
      moveResult = room.chess.move({ from, to, promotion });
    } catch {
      this.callbacks.onSocketEvent(socketId, 'move_rejected', {
        reason: 'Illegal move',
        currentFen: room.chess.fen(),
      });
      return false;
    }

    if (!moveResult) {
      this.callbacks.onSocketEvent(socketId, 'move_rejected', {
        reason: 'Illegal move',
        currentFen: room.chess.fen(),
      });
      return false;
    }

    // Add increment after legal move
    if (room.timeControl) {
      room.clocks[turn] += room.timeControl.incrementMs;
      room.lastClockUpdateAt = now;
    }

    room.lastMove = { from: moveResult.from, to: moveResult.to };
    room.pendingDrawFrom = null;
    room.telemetry[turn].push({
      moveTimeMs: moveElapsed,
      blurCountSinceLastMove: Math.max(0, blurCount),
    });

    this.callbacks.onRoomEvent(room.id, 'move_applied', {
      from: moveResult.from,
      to: moveResult.to,
      san: moveResult.san,
      fen: room.chess.fen(),
      pgn: room.chess.pgn(),
      turn: room.chess.turn(),
      clocks: { ...room.clocks },
      isCheck: room.chess.inCheck(),
      lastMove: room.lastMove,
    });

    // Check endgame
    const endgame = this.detectEndgame(room.chess, turn);
    if (endgame.status !== 'playing') {
      void this.concludeGame(room, endgame.status, endgame.winner, endgame.termination);
    }

    return true;
  }

  offerDraw(socketId: string, rawRoomId: string): void {
    const room = this.getRoom(rawRoomId);
    if (!room || room.status !== 'playing') return;
    const color = this.findColorBySocket(room, socketId);
    if (!color) return;
    room.pendingDrawFrom = color;
    this.callbacks.onRoomEvent(room.id, 'draw_offered', { fromColor: color });
  }

  respondDraw(socketId: string, rawRoomId: string, accept: boolean): void {
    const room = this.getRoom(rawRoomId);
    if (!room || room.status !== 'playing' || !room.pendingDrawFrom) return;
    const color = this.findColorBySocket(room, socketId);
    if (!color || color === room.pendingDrawFrom) return;

    room.pendingDrawFrom = null;
    if (accept) {
      void this.concludeGame(room, 'draw_agreement', 'draw', 'draw');
    } else {
      this.callbacks.onRoomEvent(room.id, 'room_state', this.serializeRoom(room));
    }
  }

  resign(socketId: string, rawRoomId: string): void {
    const room = this.getRoom(rawRoomId);
    if (!room || room.status !== 'playing') return;
    const color = this.findColorBySocket(room, socketId);
    if (!color) return;
    const winner: PieceColor = color === 'w' ? 'b' : 'w';
    void this.concludeGame(room, 'resigned', winner, 'resigned');
  }

  abort(socketId: string, rawRoomId: string): boolean {
    const room = this.getRoom(rawRoomId);
    if (!room || room.status !== 'playing') return false;
    const color = this.findColorBySocket(room, socketId);
    if (!color) return false;
    // Allowed only before both players complete Move 1
    if (room.chess.history().length >= 2) return false;
    this.stopTimers(room);
    room.status = 'aborted';
    room.winner = null;
    this.callbacks.onRoomEvent(room.id, 'game_over', {
      result: '1/2-1/2',
      termination: 'aborted',
      winner: null,
      finalFen: room.chess.fen(),
      pgn: room.chess.pgn(),
    });
    return true;
  }

  requestRematch(socketId: string, rawRoomId: string): void {
    const room = this.getRoom(rawRoomId);
    if (!room || room.status === 'playing' || room.status === 'waiting') return;
    const color = this.findColorBySocket(room, socketId);
    if (!color) return;

    room.rematchVotes.add(color);
    if (room.rematchVotes.size === 2 && room.players.w && room.players.b) {
      // Swap colors
      const prevWhite = room.players.w;
      const prevBlack = room.players.b;
      prevWhite.color = 'b';
      prevBlack.color = 'w';
      room.players.w = prevBlack;
      room.players.b = prevWhite;

      room.chess = new Chess();
      room.status = 'playing';
      room.winner = null;
      room.lastMove = null;
      room.pendingDrawFrom = null;
      room.rematchVotes.clear();
      const initialMs = room.timeControl ? room.timeControl.initialMs : 0;
      room.clocks = { w: initialMs, b: initialMs };
      room.lastClockUpdateAt = null;
      this.startClockLoop(room);

      const state = this.serializeRoom(room);
      this.callbacks.onRoomEvent(room.id, 'room_state', state);
      this.callbacks.onRoomEvent(room.id, 'game_start', state);
    } else {
      this.callbacks.onRoomEvent(room.id, 'room_state', this.serializeRoom(room));
    }
  }

  sendChat(socketId: string, rawRoomId: string, rawMessage: string): boolean {
    const room = this.getRoom(rawRoomId);
    if (!room) return false;
    const color = this.findColorBySocket(room, socketId);
    if (!color) return false;
    const sender = room.players[color]?.name ?? 'Player';

    const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';
    if (!message || message.length > CHAT_MAX_LEN) return false;

    const now = Date.now();
    const history = (room.chatHistoryBySocket.get(socketId) ?? []).filter(
      (ts) => now - ts < CHAT_WINDOW_MS,
    );
    if (history.length >= CHAT_MAX_PER_WINDOW) return false;
    history.push(now);
    room.chatHistoryBySocket.set(socketId, history);

    this.callbacks.onRoomEvent(room.id, 'chat_message', {
      sender,
      message,
      timestamp: now,
    });
    return true;
  }

  handleDisconnect(socketId: string): void {
    const roomId = this.socketToRoom.get(socketId);
    this.socketToRoom.delete(socketId);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room) return;

    const color = this.findColorBySocket(room, socketId);
    if (!color || !room.players[color]) return;

    room.players[color]!.connected = false;
    this.callbacks.onRoomEvent(room.id, 'room_state', this.serializeRoom(room));

    if (room.status !== 'playing') return;

    const graceSecondsRemaining = Math.round(this.graceMs / 1000);
    this.callbacks.onRoomEvent(room.id, 'opponent_disconnected', {
      color,
      graceSecondsRemaining,
    });

    if (room.disconnectTimers[color]) {
      clearTimeout(room.disconnectTimers[color]!);
    }

    room.disconnectTimers[color] = setTimeout(() => {
      if (room.status !== 'playing' || room.players[color]?.connected) return;
      const winner: PieceColor = color === 'w' ? 'b' : 'w';
      void this.concludeGame(room, 'abandoned', winner, 'abandoned');
    }, this.graceMs);
  }

  private findColorBySocket(room: Room, socketId: string): PieceColor | null {
    if (room.players.w?.socketId === socketId) return 'w';
    if (room.players.b?.socketId === socketId) return 'b';
    return null;
  }

  private computeLiveClocks(room: Room): { w: number; b: number } {
    const clocks = { ...room.clocks };
    if (
      room.status === 'playing' &&
      room.timeControl &&
      room.chess.history().length > 0 &&
      room.lastClockUpdateAt
    ) {
      const turn = room.chess.turn();
      const elapsed = Date.now() - room.lastClockUpdateAt;
      clocks[turn] = Math.max(0, clocks[turn] - elapsed);
    }
    return clocks;
  }

  private startClockLoop(room: Room): void {
    if (room.clockTimer) clearInterval(room.clockTimer);
    if (!room.timeControl) return;

    room.clockTimer = setInterval(() => {
      if (room.status !== 'playing' || !room.timeControl) {
        this.stopTimers(room);
        return;
      }
      if (room.chess.history().length === 0 || !room.lastClockUpdateAt) return;

      const turn = room.chess.turn();
      const elapsed = Date.now() - room.lastClockUpdateAt;
      const remaining = Math.max(0, room.clocks[turn] - elapsed);
      if (remaining === 0) {
        room.clocks[turn] = 0;
        this.finishByTimeout(room, turn);
      }
    }, 250);
  }

  private finishByTimeout(room: Room, timedOutColor: PieceColor): void {
    const opponent: PieceColor = timedOutColor === 'w' ? 'b' : 'w';
    const canMate = hasSufficientMatingMaterial(room.chess, opponent);
    const winner: PieceColor | 'draw' = canMate ? opponent : 'draw';
    void this.concludeGame(room, 'timeout', winner, 'timeout');
  }

  private detectEndgame(
    chess: Chess,
    mover: PieceColor,
  ): { status: RoomStatus; winner: PieceColor | 'draw' | null; termination: string } {
    if (chess.isCheckmate()) {
      return { status: 'checkmate', winner: mover, termination: 'checkmate' };
    }
    if (chess.isStalemate()) {
      return { status: 'stalemate', winner: 'draw', termination: 'draw' };
    }
    if (chess.isThreefoldRepetition()) {
      return { status: 'draw_repetition', winner: 'draw', termination: 'draw' };
    }
    if (chess.isInsufficientMaterial()) {
      return { status: 'draw_insufficient', winner: 'draw', termination: 'draw' };
    }
    if (chess.isDraw()) {
      return { status: 'draw_50_move', winner: 'draw', termination: 'draw' };
    }
    return { status: 'playing', winner: null, termination: '' };
  }

  private async concludeGame(
    room: Room,
    status: RoomStatus,
    winner: PieceColor | 'draw' | null,
    termination: string,
  ): Promise<void> {
    if (room.status !== 'playing') return;
    this.stopTimers(room);
    room.status = status;
    room.winner = winner;

    const result = resultFromWinner(winner);
    const finalFen = room.chess.fen();
    const pgn = room.chess.pgn();

    this.callbacks.onRoomEvent(room.id, 'game_over', {
      result,
      termination,
      winner,
      finalFen,
      pgn,
    });
    this.callbacks.onRoomEvent(room.id, 'room_state', this.serializeRoom(room));

    const wId = room.players.w?.userId ?? room.players.w?.sessionId ?? null;
    const bId = room.players.b?.userId ?? room.players.b?.sessionId ?? null;
    let savedId = room.id;
    if (room.players.w?.userId || room.players.b?.userId || room.isRanked) {
      const saved = await saveCompletedGame({
        white_player_id: room.players.w?.userId ?? null,
        black_player_id: room.players.b?.userId ?? null,
        white_name: room.players.w?.name ?? 'Guest',
        black_name: room.players.b?.name ?? 'Guest',
        mode: 'online_friend',
        time_control: formatTimeControlLabel(room.timeControl),
        result,
        termination,
        pgn,
        final_fen: finalFen,
      });
      savedId = saved.id;
    }

    if (room.isRanked && room.ratingCategory && wId && bId) {
      const cat = room.ratingCategory;
      const wName = room.players.w?.name ?? 'Player';
      const bName = room.players.b?.name ?? 'Player';
      const [wRating, bRating] = await Promise.all([
        getUserRating(wId, cat, wName),
        getUserRating(bId, cat, bName),
      ]);
      const wScore: 0 | 0.5 | 1 = winner === 'w' ? 1 : winner === 'b' ? 0 : 0.5;
      const bScore: 0 | 0.5 | 1 = winner === 'b' ? 1 : winner === 'w' ? 0 : 0.5;
      const nextW = updateGlicko2(wRating, bRating, wScore);
      const nextB = updateGlicko2(bRating, wRating, bScore);
      await Promise.all([
        saveUserRating(wId, wName, cat, nextW),
        saveUserRating(bId, bName, cat, nextB),
      ]);
      this.callbacks.onRoomEvent(room.id, 'rating_updated', {
        category: cat,
        w: { before: wRating.rating, after: nextW.rating },
        b: { before: bRating.rating, after: nextB.rating },
      });

      // Anti-cheat evaluation
      for (const color of ['w', 'b'] as const) {
        const uid = color === 'w' ? wId : bId;
        const flags = evaluateFairPlay(uid, savedId, room.telemetry[color]);
        for (const f of flags) await recordFairPlayFlag(f);
      }
    }
  }

  private stopTimers(room: Room): void {
    if (room.clockTimer) {
      clearInterval(room.clockTimer);
      room.clockTimer = null;
    }
    for (const c of ['w', 'b'] as const) {
      if (room.disconnectTimers[c]) {
        clearTimeout(room.disconnectTimers[c]!);
        room.disconnectTimers[c] = null;
      }
    }
  }
}
