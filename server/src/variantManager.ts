import { FogOfWarEngine, type FogPlayerView } from '../../shared/fogOfWarEngine.js';
import {
  FOUR_TURN_ORDER,
  FourPlayerEngine,
  type FourMove,
  type FourPlayerColor,
  type FourPlayerSubMode,
} from '../../shared/fourPlayerEngine.js';
import type { PieceColor, PlayerInfo } from './types.js';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode(existing: { has: (k: string) => boolean }): string {
  for (let i = 0; i < 20; i++) {
    let code = '';
    for (let j = 0; j < 6; j++) code += CHARS[Math.floor(Math.random() * CHARS.length)];
    if (!existing.has(code)) return code;
  }
  return Date.now().toString(36).toUpperCase().slice(-6);
}

export interface FogRoom {
  id: string;
  engine: FogOfWarEngine;
  status: 'waiting' | 'playing' | 'king_captured' | 'resigned';
  winner: PieceColor | null;
  players: {
    w: (PlayerInfo & { socketId: string }) | null;
    b: (PlayerInfo & { socketId: string }) | null;
  };
  lastMove: { from: string; to: string } | null;
}

export interface FourPlayerRoom {
  id: string;
  engine: FourPlayerEngine;
  status: 'waiting' | 'playing' | 'finished';
  players: Record<FourPlayerColor, (PlayerInfo & { socketId: string }) | null>;
  clocks: Record<FourPlayerColor, number>;
  lastTickAt: number | null;
  clockTimer: ReturnType<typeof setInterval> | null;
}

export interface VariantCallbacks {
  onSocketEvent: (socketId: string, event: string, payload: unknown) => void;
  onRoomEvent: (roomId: string, event: string, payload: unknown) => void;
}

export class VariantManager {
  private fogRooms = new Map<string, FogRoom>();
  private fourRooms = new Map<string, FourPlayerRoom>();
  private callbacks: VariantCallbacks;

  constructor(callbacks: VariantCallbacks) {
    this.callbacks = callbacks;
  }

  // ---- FOG OF WAR ----
  createFogRoom(socketId: string, playerInfo: PlayerInfo): FogRoom {
    const id = makeCode(this.fogRooms);
    const room: FogRoom = {
      id,
      engine: new FogOfWarEngine(),
      status: 'waiting',
      winner: null,
      players: { w: { ...playerInfo, socketId }, b: null },
      lastMove: null,
    };
    this.fogRooms.set(id, room);
    this.emitFogState(room);
    return room;
  }

  joinFogRoom(
    socketId: string,
    rawId: string,
    playerInfo: PlayerInfo,
  ): { ok: true; room: FogRoom } | { ok: false; error: string } {
    const room = this.fogRooms.get(rawId.trim().toUpperCase());
    if (!room) return { ok: false, error: 'Fog room not found' };

    for (const c of ['w', 'b'] as const) {
      if (room.players[c]?.sessionId === playerInfo.sessionId) {
        room.players[c]!.socketId = socketId;
        this.emitFogState(room);
        return { ok: true, room };
      }
    }

    const open: PieceColor | null = !room.players.w ? 'w' : !room.players.b ? 'b' : null;
    if (!open) return { ok: false, error: 'Fog room is full' };

    room.players[open] = { ...playerInfo, socketId };
    if (room.players.w && room.players.b && room.status === 'waiting') {
      room.status = 'playing';
    }
    this.emitFogState(room);
    return { ok: true, room };
  }

  makeFogMove(
    socketId: string,
    rawId: string,
    from: string,
    to: string,
    promotion?: 'q' | 'r' | 'b' | 'n',
  ): boolean {
    const room = this.fogRooms.get(rawId.trim().toUpperCase());
    if (!room || room.status !== 'playing') return false;
    const turn = room.engine.getTurn();
    const seat = room.players[turn];
    if (!seat || seat.socketId !== socketId) {
      this.callbacks.onSocketEvent(socketId, 'fog_error', { message: 'Not your turn' });
      return false;
    }

    const res = room.engine.makeMove(from, to, promotion);
    if (!res.ok) {
      this.callbacks.onSocketEvent(socketId, 'fog_error', { message: res.reason });
      return false;
    }

    room.lastMove = { from, to };
    if (res.capturedKing) {
      room.status = 'king_captured';
      room.winner = turn;
      this.emitFogState(room);
      this.emitFogGameOver(room);
    } else {
      this.emitFogState(room);
    }
    return true;
  }

  resignFog(socketId: string, rawId: string): void {
    const room = this.fogRooms.get(rawId.trim().toUpperCase());
    if (!room || room.status !== 'playing') return;
    const color: PieceColor | null =
      room.players.w?.socketId === socketId
        ? 'w'
        : room.players.b?.socketId === socketId
          ? 'b'
          : null;
    if (!color) return;
    room.status = 'resigned';
    room.winner = color === 'w' ? 'b' : 'w';
    this.emitFogState(room);
    this.emitFogGameOver(room);
  }

  private emitFogState(room: FogRoom): void {
    for (const color of ['w', 'b'] as const) {
      const seat = room.players[color];
      if (!seat) continue;
      const vis = room.engine.getPlayerVisibility(color);
      const visibleSet = new Set(vis.visibleSquares);
      const lastMoveVisible =
        room.lastMove &&
        (visibleSet.has(room.lastMove.from) || visibleSet.has(room.lastMove.to))
          ? room.lastMove
          : null;

      const payload: FogPlayerView & {
        roomId: string;
        myColor: PieceColor;
        players: { w: string | null; b: string | null };
      } = {
        roomId: room.id,
        myColor: color,
        players: {
          w: room.players.w?.name ?? null,
          b: room.players.b?.name ?? null,
        },
        visibleSquares: vis.visibleSquares,
        visiblePieces: vis.visiblePieces,
        turn: room.engine.getTurn(),
        status: room.status,
        winner: room.winner,
        lastMoveVisible,
      };
      this.callbacks.onSocketEvent(seat.socketId, 'fog_state', payload);
    }
  }

  private emitFogGameOver(room: FogRoom): void {
    for (const color of ['w', 'b'] as const) {
      const seat = room.players[color];
      if (!seat) continue;
      this.callbacks.onSocketEvent(seat.socketId, 'fog_game_over', {
        roomId: room.id,
        status: room.status,
        winner: room.winner,
        moveLog: room.engine.moveLog,
      });
    }
  }

  // ---- 4-PLAYER CHESS ----
  createFourPlayerRoom(
    socketId: string,
    playerInfo: PlayerInfo,
    subMode: FourPlayerSubMode = 'ffa',
    initialMs = 300_000,
  ): FourPlayerRoom {
    const id = makeCode(this.fourRooms);
    const room: FourPlayerRoom = {
      id,
      engine: new FourPlayerEngine(subMode),
      status: 'waiting',
      players: {
        red: { ...playerInfo, socketId },
        blue: null,
        yellow: null,
        green: null,
      },
      clocks: { red: initialMs, blue: initialMs, yellow: initialMs, green: initialMs },
      lastTickAt: null,
      clockTimer: null,
    };
    this.fourRooms.set(id, room);
    this.emitFourState(room);
    return room;
  }

  joinFourPlayerRoom(
    socketId: string,
    rawId: string,
    playerInfo: PlayerInfo,
  ): { ok: true; room: FourPlayerRoom } | { ok: false; error: string } {
    const room = this.fourRooms.get(rawId.trim().toUpperCase());
    if (!room) return { ok: false, error: '4-Player room not found' };

    for (const c of FOUR_TURN_ORDER) {
      if (room.players[c]?.sessionId === playerInfo.sessionId) {
        room.players[c]!.socketId = socketId;
        this.emitFourState(room);
        return { ok: true, room };
      }
    }

    const open = FOUR_TURN_ORDER.find((c) => !room.players[c]);
    if (!open) return { ok: false, error: '4-Player room is full' };

    room.players[open] = { ...playerInfo, socketId };
    if (FOUR_TURN_ORDER.every((c) => room.players[c] !== null) && room.status === 'waiting') {
      room.status = 'playing';
      room.lastTickAt = Date.now();
      this.startFourClockLoop(room);
    }
    this.emitFourState(room);
    return { ok: true, room };
  }

  makeFourMove(socketId: string, rawId: string, move: FourMove): boolean {
    const room = this.fourRooms.get(rawId.trim().toUpperCase());
    if (!room || room.status !== 'playing') return false;

    const turn = room.engine.turn;
    const seat = room.players[turn];
    if (!seat || seat.socketId !== socketId) return false;

    const now = Date.now();
    if (room.lastTickAt) {
      room.clocks[turn] = Math.max(0, room.clocks[turn] - (now - room.lastTickAt));
    }
    room.lastTickAt = now;

    const res = room.engine.makeMove(move);
    if (!res.ok) return false;

    if (room.engine.status === 'finished') {
      room.status = 'finished';
      if (room.clockTimer) clearInterval(room.clockTimer);
    }
    this.emitFourState(room);
    return true;
  }

  resignFourPlayer(socketId: string, rawId: string): void {
    const room = this.fourRooms.get(rawId.trim().toUpperCase());
    if (!room || room.status !== 'playing') return;
    const color = FOUR_TURN_ORDER.find((c) => room.players[c]?.socketId === socketId);
    if (!color) return;
    room.engine.eliminatePlayer(color);
    if (room.engine.status === 'finished') {
      room.status = 'finished';
      if (room.clockTimer) clearInterval(room.clockTimer);
    }
    this.emitFourState(room);
  }

  private startFourClockLoop(room: FourPlayerRoom): void {
    if (room.clockTimer) clearInterval(room.clockTimer);
    room.clockTimer = setInterval(() => {
      if (room.status !== 'playing' || !room.lastTickAt) return;
      const now = Date.now();
      const turn = room.engine.turn;
      const remaining = Math.max(0, room.clocks[turn] - (now - room.lastTickAt));
      room.clocks[turn] = remaining;
      room.lastTickAt = now;
      if (remaining === 0) {
        room.engine.eliminatePlayer(turn);
        if (room.engine.status === 'finished') {
          room.status = 'finished';
          if (room.clockTimer) clearInterval(room.clockTimer);
        }
        this.emitFourState(room);
      }
    }, 500);
  }

  private emitFourState(room: FourPlayerRoom): void {
    const payload = {
      roomId: room.id,
      board: room.engine.board,
      turn: room.engine.turn,
      status: room.status,
      subMode: room.engine.subMode,
      eliminated: Array.from(room.engine.eliminated),
      scores: room.engine.scores,
      winner: room.engine.winner,
      clocks: room.clocks,
      players: {
        red: room.players.red ? { name: room.players.red.name, sessionId: room.players.red.sessionId } : null,
        blue: room.players.blue ? { name: room.players.blue.name, sessionId: room.players.blue.sessionId } : null,
        yellow: room.players.yellow ? { name: room.players.yellow.name, sessionId: room.players.yellow.sessionId } : null,
        green: room.players.green ? { name: room.players.green.name, sessionId: room.players.green.sessionId } : null,
      },
    };
    this.callbacks.onRoomEvent(room.id, 'four_state', payload);
  }
}
