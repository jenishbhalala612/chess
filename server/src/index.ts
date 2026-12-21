import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { Server } from 'socket.io';

try {
  process.loadEnvFile('.env');
} catch {
  // .env is optional
}

import { RoomManager } from './roomManager.js';
import { MatchmakingQueue } from './matchmaking.js';
import { VariantManager } from './variantManager.js';
import { CURATED_PUZZLES } from './puzzlesData.js';
import {
  categoryFromTimeControl,
  updateGlicko2,
  type RatingCategory,
} from './glicko2.js';
import {
  connectDatabase,
  getAllUserRatings,
  getGameById,
  getLeaderboard,
  getOrCreateProfile,
  getPuzzleStreak,
  getRatingHistory,
  getUserRating,
  isMongoEnabled,
  listGames,
  saveCompletedGame,
  saveUserRating,
  updatePuzzleStreak,
} from './storage.js';
import type { PlayerInfo, SidePreference, TimeControl } from './types.js';
import type { FourMove, FourPlayerSubMode } from '../../shared/fourPlayerEngine.js';

const PORT = Number(process.env.PORT ?? 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? '*';

export function createAppServer() {
  const app = express();
  app.use(cors({ origin: CLIENT_ORIGIN }));
  app.use(express.json());

  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: CLIENT_ORIGIN, methods: ['GET', 'POST'] },
  });

  const roomManager = new RoomManager({
    onRoomEvent: (roomId, event, payload) => {
      io.to(roomId).emit(event, payload);
    },
    onSocketEvent: (socketId, event, payload) => {
      io.to(socketId).emit(event, payload);
    },
  });

  const variantManager = new VariantManager({
    onRoomEvent: (roomId, event, payload) => {
      io.to(roomId).emit(event, payload);
    },
    onSocketEvent: (socketId, event, payload) => {
      io.to(socketId).emit(event, payload);
    },
  });

  const matchmaking = new MatchmakingQueue();
  const activeQueueKeys = new Set<string>();
  const queueTimeControls = new Map<string, TimeControl>();

  // Periodic matchmaking sweep (1s)
  const matchInterval = setInterval(() => {
    for (const key of activeQueueKeys) {
      if (key.startsWith('4player:')) {
        const groups = matchmaking.popFourPlayerMatches(key);
        const subMode: FourPlayerSubMode = key.endsWith('teams') ? 'teams' : 'ffa';
        for (const group of groups) {
          const [first, ...rest] = group;
          const room = variantManager.createFourPlayerRoom(
            first.socketId,
            { sessionId: first.sessionId, userId: first.userId, name: first.name },
            subMode,
          );
          io.sockets.sockets.get(first.socketId)?.join(room.id);
          for (const p of rest) {
            io.sockets.sockets.get(p.socketId)?.join(room.id);
            variantManager.joinFourPlayerRoom(p.socketId, room.id, {
              sessionId: p.sessionId,
              userId: p.userId,
              name: p.name,
            });
          }
          for (const p of group) {
            io.to(p.socketId).emit('four_match_found', { roomId: room.id });
          }
        }
        continue;
      }

      const pairs = matchmaking.popMatches(key);
      const tc = queueTimeControls.get(key) ?? { initialMs: 180_000, incrementMs: 0 };
      for (const [p1, p2] of pairs) {
        const p1White = Math.random() < 0.5;
        const white = p1White ? p1 : p2;
        const black = p1White ? p2 : p1;
        const room = roomManager.createRoom(
          white.socketId,
          tc,
          'white',
          { sessionId: white.sessionId, userId: white.userId, name: white.name },
          true,
        );
        io.sockets.sockets.get(white.socketId)?.join(room.id);
        io.sockets.sockets.get(black.socketId)?.join(room.id);
        roomManager.joinRoom(black.socketId, room.id, {
          sessionId: black.sessionId,
          userId: black.userId,
          name: black.name,
        });
        io.to(room.id).emit('match_found', { roomId: room.id });
      }
    }
  }, 1000);

  httpServer.on('close', () => clearInterval(matchInterval));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, database: isMongoEnabled() ? 'mongodb' : 'memory' });
  });

  app.get('/api/games', async (req, res) => {
    const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));
    const games = await listGames(userId, limit, offset);
    res.json({ games });
  });

  app.get('/api/games/:id', async (req, res) => {
    const game = await getGameById(req.params.id);
    if (!game) {
      res.status(404).json({ error: 'Game not found' });
      return;
    }
    res.json({ game });
  });

  app.post('/api/games', async (req, res) => {
    const body = req.body as Partial<{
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
    }>;

    if (!body.white_name || !body.black_name || !body.mode || !body.result || !body.final_fen) {
      res.status(400).json({ error: 'Missing required game fields' });
      return;
    }

    const saved = await saveCompletedGame({
      white_player_id: body.white_player_id ?? null,
      black_player_id: body.black_player_id ?? null,
      white_name: body.white_name,
      black_name: body.black_name,
      mode: body.mode,
      time_control: body.time_control ?? 'untimed',
      result: body.result,
      termination: body.termination ?? 'unknown',
      pgn: body.pgn ?? '',
      final_fen: body.final_fen,
    });
    res.status(201).json({ game: saved });
  });

  app.get('/api/profile/:id', async (req, res) => {
    const username =
      typeof req.query.username === 'string' ? req.query.username : undefined;
    const profile = await getOrCreateProfile(req.params.id, username);
    res.json({ profile });
  });

  // Level 3: Ratings & Leaderboards
  app.get('/api/ratings/:userId', async (req, res) => {
    const [ratings, history] = await Promise.all([
      getAllUserRatings(req.params.userId),
      getRatingHistory(req.params.userId),
    ]);
    res.json({ ratings, history });
  });

  app.get('/api/leaderboard/:category', async (req, res) => {
    const category = req.params.category as RatingCategory;
    const entries = await getLeaderboard(category, 100);
    res.json({ category, entries });
  });

  // Level 3: Live Games Directory
  app.get('/api/live-games', (_req, res) => {
    res.json({ games: roomManager.listActiveRooms() });
  });

  // Level 3: Tactical Puzzles
  app.get('/api/puzzles/next', async (req, res) => {
    const theme = typeof req.query.theme === 'string' ? req.query.theme : '';
    const userId = typeof req.query.userId === 'string' ? req.query.userId : '';
    const excludeId = typeof req.query.excludeId === 'string' ? req.query.excludeId : '';

    let targetRating = Number(req.query.rating ?? 1200);
    let streak = { streak: 0, best_streak: 0 };
    if (userId) {
      const [r, s] = await Promise.all([
        getUserRating(userId, 'puzzle'),
        getPuzzleStreak(userId),
      ]);
      targetRating = r.rating;
      streak = s;
    }

    let pool = CURATED_PUZZLES.filter((p) => p.id !== excludeId);
    if (theme) {
      const themed = pool.filter((p) => p.themes.includes(theme));
      if (themed.length > 0) pool = themed;
    }
    pool.sort((a, b) => Math.abs(a.rating - targetRating) - Math.abs(b.rating - targetRating));
    const puzzle = pool[0] ?? CURATED_PUZZLES[0];
    res.json({ puzzle, userRating: targetRating, streak });
  });

  app.post('/api/puzzles/attempt', async (req, res) => {
    const body = req.body as {
      userId?: string;
      username?: string;
      puzzleRating?: number;
      solved?: boolean;
    };
    const userId = body.userId || 'guest-puzzle';
    const current = await getUserRating(userId, 'puzzle', body.username ?? 'Player');
    const puzzleTuple = {
      rating: body.puzzleRating ?? 1200,
      rd: 80,
      volatility: 0.06,
      games_played: 10,
    };
    const next = updateGlicko2(current, puzzleTuple, body.solved ? 1 : 0);
    await saveUserRating(userId, body.username ?? 'Player', 'puzzle', next);
    const streak = await updatePuzzleStreak(userId, Boolean(body.solved));
    res.json({ rating: next.rating, streak });
  });

  io.on('connection', (socket) => {
    // Lag compensation heartbeat
    socket.on('ping_heartbeat', (ack?: (res: { serverTs: number }) => void) => {
      if (typeof ack === 'function') ack({ serverTs: Date.now() });
    });

    // Ranked matchmaking queues
    socket.on(
      'join_queue',
      async (payload: {
        queueKey: string;
        timeControl?: TimeControl;
        playerInfo: PlayerInfo;
      }) => {
        const key = payload.queueKey;
        activeQueueKeys.add(key);
        if (payload.timeControl) queueTimeControls.set(key, payload.timeControl);

        const uid = payload.playerInfo.userId ?? payload.playerInfo.sessionId;
        const cat: RatingCategory = key.startsWith('4player')
          ? '4player'
          : key.startsWith('fog')
            ? 'fog'
            : payload.timeControl
              ? categoryFromTimeControl(payload.timeControl.initialMs)
              : 'blitz';
        const ratingDoc = await getUserRating(uid, cat, payload.playerInfo.name);

        matchmaking.enqueue({
          socketId: socket.id,
          sessionId: payload.playerInfo.sessionId,
          userId: payload.playerInfo.userId ?? null,
          name: payload.playerInfo.name,
          rating: ratingDoc.rating,
          queueKey: key,
          joinedAt: Date.now(),
        });
        socket.emit('queue_joined', {
          queueKey: key,
          rating: ratingDoc.rating,
          queueSize: matchmaking.getQueueSize(key),
        });
      },
    );

    socket.on('leave_queue', () => {
      matchmaking.removeBySocket(socket.id);
      socket.emit('queue_left');
    });

    // Spectator Mode (read-only)
    socket.on('spectate_room', (payload: { roomId: string }) => {
      if (!payload?.roomId) return;
      const room = roomManager.getRoom(payload.roomId);
      if (!room) {
        socket.emit('room_error', { message: 'Live game not found' });
        return;
      }
      void socket.join(room.id);
      socket.emit('room_state', roomManager.serializeRoom(room));
    });

    socket.on(
      'create_room',
      (
        payload: {
          timeControl: TimeControl | null;
          sidePreference: SidePreference;
          playerInfo: PlayerInfo;
        },
        ack?: (res: { roomId: string }) => void,
      ) => {
        const room = roomManager.createRoom(
          socket.id,
          payload?.timeControl ?? null,
          payload?.sidePreference ?? 'random',
          payload?.playerInfo ?? { sessionId: socket.id, name: 'Guest' },
        );
        void socket.join(room.id);
        const state = roomManager.serializeRoom(room);
        socket.emit('room_state', state);
        if (typeof ack === 'function') ack({ roomId: room.id });
      },
    );

    socket.on(
      'join_room',
      (payload: { roomId: string; playerInfo: PlayerInfo }) => {
        if (!payload?.roomId) {
          socket.emit('room_error', { message: 'Room code required' });
          return;
        }
        const normalized = payload.roomId.trim().toUpperCase();
        void socket.join(normalized);
        const result = roomManager.joinRoom(
          socket.id,
          normalized,
          payload.playerInfo ?? { sessionId: socket.id, name: 'Guest' },
        );
        if (!result.ok) {
          void socket.leave(normalized);
          socket.emit('room_error', { message: result.error });
        }
      },
    );

    socket.on(
      'make_move',
      (payload: {
        roomId: string;
        from: string;
        to: string;
        promotion?: string;
        clientPingMs?: number;
        blurCount?: number;
      }) => {
        if (!payload?.roomId) return;
        roomManager.makeMove(
          socket.id,
          payload.roomId,
          payload.from,
          payload.to,
          payload.promotion,
          payload.clientPingMs ?? 0,
          payload.blurCount ?? 0,
        );
      },
    );

    socket.on('offer_draw', (payload: { roomId: string }) => {
      if (payload?.roomId) roomManager.offerDraw(socket.id, payload.roomId);
    });

    socket.on('respond_draw', (payload: { roomId: string; accept: boolean }) => {
      if (payload?.roomId) {
        roomManager.respondDraw(socket.id, payload.roomId, Boolean(payload.accept));
      }
    });

    socket.on('resign', (payload: { roomId: string }) => {
      if (payload?.roomId) roomManager.resign(socket.id, payload.roomId);
    });

    socket.on('abort', (payload: { roomId: string }) => {
      if (payload?.roomId) roomManager.abort(socket.id, payload.roomId);
    });

    socket.on('request_rematch', (payload: { roomId: string }) => {
      if (payload?.roomId) roomManager.requestRematch(socket.id, payload.roomId);
    });

    socket.on('send_chat', (payload: { roomId: string; message: string }) => {
      if (payload?.roomId) {
        roomManager.sendChat(socket.id, payload.roomId, payload.message);
      }
    });

    // Fog of War events
    socket.on(
      'fog_create',
      (
        payload: { playerInfo: PlayerInfo },
        ack?: (res: { roomId: string }) => void,
      ) => {
        const room = variantManager.createFogRoom(
          socket.id,
          payload?.playerInfo ?? { sessionId: socket.id, name: 'Guest' },
        );
        if (typeof ack === 'function') ack({ roomId: room.id });
      },
    );

    socket.on('fog_join', (payload: { roomId: string; playerInfo: PlayerInfo }) => {
      const res = variantManager.joinFogRoom(
        socket.id,
        payload.roomId,
        payload.playerInfo ?? { sessionId: socket.id, name: 'Guest' },
      );
      if (!res.ok) socket.emit('fog_error', { message: res.error });
    });

    socket.on(
      'fog_move',
      (payload: {
        roomId: string;
        from: string;
        to: string;
        promotion?: 'q' | 'r' | 'b' | 'n';
      }) => {
        variantManager.makeFogMove(
          socket.id,
          payload.roomId,
          payload.from,
          payload.to,
          payload.promotion,
        );
      },
    );

    socket.on('fog_resign', (payload: { roomId: string }) => {
      variantManager.resignFog(socket.id, payload.roomId);
    });

    // 4-Player Chess events
    socket.on(
      'four_create',
      (
        payload: { playerInfo: PlayerInfo; subMode?: FourPlayerSubMode },
        ack?: (res: { roomId: string }) => void,
      ) => {
        const room = variantManager.createFourPlayerRoom(
          socket.id,
          payload?.playerInfo ?? { sessionId: socket.id, name: 'Guest' },
          payload?.subMode ?? 'ffa',
        );
        void socket.join(room.id);
        if (typeof ack === 'function') ack({ roomId: room.id });
      },
    );

    socket.on('four_join', (payload: { roomId: string; playerInfo: PlayerInfo }) => {
      const normalized = payload.roomId.trim().toUpperCase();
      void socket.join(normalized);
      const res = variantManager.joinFourPlayerRoom(
        socket.id,
        normalized,
        payload.playerInfo ?? { sessionId: socket.id, name: 'Guest' },
      );
      if (!res.ok) {
        void socket.leave(normalized);
        socket.emit('four_error', { message: res.error });
      }
    });

    socket.on('four_move', (payload: { roomId: string; move: FourMove }) => {
      variantManager.makeFourMove(socket.id, payload.roomId, payload.move);
    });

    socket.on('four_resign', (payload: { roomId: string }) => {
      variantManager.resignFourPlayer(socket.id, payload.roomId);
    });

    socket.on('disconnect', () => {
      matchmaking.removeBySocket(socket.id);
      roomManager.handleDisconnect(socket.id);
    });
  });

  return { app, httpServer, io, roomManager };
}

if (process.env.NODE_ENV !== 'test') {
  void connectDatabase().then(() => {
    const { httpServer } = createAppServer();
    httpServer.listen(PORT, () => {
      console.log(`Chess server listening on http://localhost:${PORT}`);
    });
  });
}
