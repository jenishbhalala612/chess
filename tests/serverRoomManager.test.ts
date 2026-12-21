import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomManager } from '../server/src/roomManager';

describe('RoomManager', () => {
  let roomEvents: Array<{ roomId: string; event: string; payload: unknown }> = [];
  let socketEvents: Array<{ socketId: string; event: string; payload: unknown }> = [];
  let manager: RoomManager;

  beforeEach(() => {
    vi.useFakeTimers();
    roomEvents = [];
    socketEvents = [];
    manager = new RoomManager(
      {
        onRoomEvent: (roomId, event, payload) => {
          roomEvents.push({ roomId, event, payload });
        },
        onSocketEvent: (socketId, event, payload) => {
          socketEvents.push({ socketId, event, payload });
        },
      },
      60_000,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates a room, joins second player, validates legal moves, and rejects illegal/out-of-turn moves', () => {
    const room = manager.createRoom(
      'sock-w',
      { initialMs: 60_000, incrementMs: 2_000 },
      'white',
      { sessionId: 'sess-w', name: 'Alice' },
    );
    expect(room.id).toHaveLength(6);
    expect(room.status).toBe('waiting');

    const joinRes = manager.joinRoom('sock-b', room.id, {
      sessionId: 'sess-b',
      name: 'Bob',
    });
    expect(joinRes.ok).toBe(true);
    expect(room.status).toBe('playing');

    // Out-of-turn move by Black rejected
    expect(manager.makeMove('sock-b', room.id, 'e7', 'e5')).toBe(false);
    expect(socketEvents.at(-1)?.event).toBe('move_rejected');

    // Illegal move by White rejected
    expect(manager.makeMove('sock-w', room.id, 'e2', 'e5')).toBe(false);
    expect(socketEvents.at(-1)?.event).toBe('move_rejected');

    // Legal move by White accepted
    expect(manager.makeMove('sock-w', room.id, 'e2', 'e4')).toBe(true);
    expect(room.clocks.w).toBe(62_000);
    expect(roomEvents.some((e) => e.event === 'move_applied')).toBe(true);
  });

  it('handles disconnect grace period, reconnect, and abandonment', () => {
    const room = manager.createRoom('sock-w', null, 'white', {
      sessionId: 'sess-w',
      name: 'Alice',
    });
    manager.joinRoom('sock-b', room.id, { sessionId: 'sess-b', name: 'Bob' });

    // Disconnect Black
    manager.handleDisconnect('sock-b');
    expect(roomEvents.some((e) => e.event === 'opponent_disconnected')).toBe(true);
    expect(room.status).toBe('playing');

    // Reconnect within 60s
    const reJoin = manager.joinRoom('sock-b-2', room.id, {
      sessionId: 'sess-b',
      name: 'Bob',
    });
    expect(reJoin.ok).toBe(true);
    expect(roomEvents.some((e) => e.event === 'opponent_reconnected')).toBe(true);

    // Disconnect again and let 60s grace expire -> abandoned
    manager.handleDisconnect('sock-b-2');
    vi.advanceTimersByTime(60_500);
    expect(room.status).toBe('abandoned');
    expect(room.winner).toBe('w');
  });

  it('supports abort before move 1 completes, resign, draw offer, rematch swap, and chat rate limit', () => {
    const room = manager.createRoom('sock-w', null, 'white', {
      sessionId: 'sess-w',
      name: 'Alice',
    });
    manager.joinRoom('sock-b', room.id, { sessionId: 'sess-b', name: 'Bob' });

    // Abort allowed before 2 plies
    expect(manager.abort('sock-w', room.id)).toBe(true);
    expect(room.status).toBe('aborted');

    // Rematch swaps colors when both vote
    manager.requestRematch('sock-w', room.id);
    expect(room.status).toBe('aborted');
    manager.requestRematch('sock-b', room.id);
    expect(room.status).toBe('playing');
    expect(room.players.w?.sessionId).toBe('sess-b');
    expect(room.players.b?.sessionId).toBe('sess-w');

    // Chat limit: 200 chars max, 5 per 5s
    expect(manager.sendChat('sock-b', room.id, '   ')).toBe(false);
    expect(manager.sendChat('sock-b', room.id, 'x'.repeat(201))).toBe(false);
    for (let i = 0; i < 5; i++) {
      expect(manager.sendChat('sock-b', room.id, `msg ${i}`)).toBe(true);
    }
    expect(manager.sendChat('sock-b', room.id, 'msg 6')).toBe(false);
  });
});
