import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { io, type Socket } from 'socket.io-client';
import { SERVER_URL } from '../lib/api';
import { playSound } from '../lib/sound';
import { loadSettings, saveSettings } from '../lib/storage';
import type {
  ChatMessage,
  GameStatus,
  LocalGameState,
  MaterialSummary,
  MoveRow,
  OnlineRoomPlayers,
  PieceColor,
  PieceType,
  PromotionPiece,
  SidePreference,
  TimeControl,
} from '../types/chess';

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const STARTING_COUNTS: Record<Exclude<PieceType, 'k'>, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
};

const CAPTURE_ORDER: Record<PieceType, number> = {
  q: 1,
  r: 2,
  b: 3,
  n: 4,
  p: 5,
  k: 6,
};

interface ServerRoomState {
  roomId: string;
  fen: string;
  pgn: string;
  turn: PieceColor;
  status: GameStatus;
  winner: PieceColor | 'draw' | null;
  lastMove: { from: string; to: string } | null;
  timeControl: TimeControl | null;
  clocks: { w: number; b: number };
  players: OnlineRoomPlayers;
  pendingDrawFrom: PieceColor | null;
  rematchVotes: PieceColor[];
}

function findKingSquare(chess: Chess, color: PieceColor): string | null {
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece && piece.type === 'k' && piece.color === color) {
        return piece.square;
      }
    }
  }
  return null;
}

function computeMaterial(chess: Chess): MaterialSummary {
  const onBoard: Record<PieceColor, Record<Exclude<PieceType, 'k'>, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  };
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.type === 'k') continue;
      onBoard[cell.color][cell.type]++;
    }
  }
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];
  let wScore = 0;
  let bScore = 0;
  for (const type of Object.keys(STARTING_COUNTS) as Array<Exclude<PieceType, 'k'>>) {
    wScore += onBoard.w[type] * PIECE_VALUES[type];
    bScore += onBoard.b[type] * PIECE_VALUES[type];
    for (let i = 0; i < Math.max(0, STARTING_COUNTS[type] - onBoard.b[type]); i++) {
      capturedByWhite.push(type);
    }
    for (let i = 0; i < Math.max(0, STARTING_COUNTS[type] - onBoard.w[type]); i++) {
      capturedByBlack.push(type);
    }
  }
  capturedByWhite.sort((a, b) => CAPTURE_ORDER[a] - CAPTURE_ORDER[b]);
  capturedByBlack.sort((a, b) => CAPTURE_ORDER[a] - CAPTURE_ORDER[b]);
  const diff = wScore - bScore;
  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: diff > 0 ? diff : 0,
    blackAdvantage: diff < 0 ? -diff : 0,
  };
}

function buildMoveRows(chess: Chess): MoveRow[] {
  const history = chess.history();
  const rows: MoveRow[] = [];
  for (let i = 0; i < history.length; i += 2) {
    rows.push({
      moveNumber: i / 2 + 1,
      white: history[i],
      black: history[i + 1],
    });
  }
  return rows;
}

export interface UseOnlineChessOptions {
  sessionId: string;
  userId: string | null;
  playerName: string;
  initialRoomId?: string | null;
}

export function useOnlineChessGame({
  sessionId,
  userId,
  playerName,
  initialRoomId,
}: UseOnlineChessOptions) {
  const initialSettings = useMemo(() => loadSettings(), []);
  const socketRef = useRef<Socket | null>(null);
  const chessRef = useRef<Chess>(new Chess());

  const [roomId, setRoomId] = useState<string | null>(initialRoomId ?? null);
  const [connected, setConnected] = useState(false);
  const [isWakingServer, setIsWakingServer] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [players, setPlayers] = useState<OnlineRoomPlayers>({ w: null, b: null });
  const [pendingDrawFrom, setPendingDrawFrom] = useState<PieceColor | null>(null);
  const [rematchVotes, setRematchVotes] = useState<PieceColor[]>([]);
  const [opponentDisconnectSec, setOpponentDisconnectSec] = useState<number | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [themeId, setThemeIdState] = useState(initialSettings.themeId);
  const [muted, setMuted] = useState(initialSettings.muted);
  const [manualFlipped, setManualFlipped] = useState(false);
  const [premove, setPremove] = useState<{ from: string; to: string } | null>(null);
  const [pingMs, setPingMs] = useState(0);
  const blurCountRef = useRef(0);
  const premoveRef = useRef<{ from: string; to: string } | null>(null);
  premoveRef.current = premove;

  const [gameState, setGameState] = useState<LocalGameState>(() => ({
    fen: new Chess().fen(),
    pgn: '',
    turn: 'w',
    status: 'waiting',
    winner: null,
    lastMove: null,
    orientation: 'white',
    autoFlip: false,
    timeControl: null,
    clocks: { w: 0, b: 0 },
  }));

  const myColor: PieceColor | null = useMemo(() => {
    if (players.w?.sessionId === sessionId) return 'w';
    if (players.b?.sessionId === sessionId) return 'b';
    return null;
  }, [players, sessionId]);

  const syncChessInstance = useCallback((fen: string, pgn: string) => {
    const chess = new Chess();
    if (pgn) {
      try {
        chess.loadPgn(pgn);
        chessRef.current = chess;
        return;
      } catch {
        // fallback to fen
      }
    }
    try {
      chess.load(fen);
    } catch {
      // fallback
    }
    chessRef.current = chess;
  }, []);

  // Connect Socket.IO client
  useEffect(() => {
    const wakeTimer = setTimeout(() => {
      setIsWakingServer(true);
    }, 2_000);

    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      clearTimeout(wakeTimer);
      setIsWakingServer(false);
      setConnected(true);
      setErrorMsg(null);
      if (initialRoomId) {
        socket.emit('join_room', {
          roomId: initialRoomId,
          playerInfo: { sessionId, userId, name: playerName },
        });
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room_error', (payload: { message: string }) => {
      setErrorMsg(payload.message);
    });

    socket.on('room_state', (state: ServerRoomState) => {
      setRoomId(state.roomId);
      setPlayers(state.players);
      setPendingDrawFrom(state.pendingDrawFrom);
      setRematchVotes(state.rematchVotes);
      syncChessInstance(state.fen, state.pgn);

      const assignedColor: PieceColor | null =
        state.players.w?.sessionId === sessionId
          ? 'w'
          : state.players.b?.sessionId === sessionId
            ? 'b'
            : null;

      setGameState((prev) => ({
        ...prev,
        fen: state.fen,
        pgn: state.pgn,
        turn: state.turn,
        status: state.status,
        winner: state.winner,
        lastMove: state.lastMove,
        timeControl: state.timeControl,
        clocks: state.clocks,
        orientation: assignedColor === 'b' ? 'black' : 'white',
      }));
    });

    socket.on(
      'move_applied',
      (payload: {
        from: string;
        to: string;
        san: string;
        fen: string;
        pgn: string;
        turn: PieceColor;
        clocks: { w: number; b: number };
        isCheck: boolean;
        lastMove: { from: string; to: string };
      }) => {
        syncChessInstance(payload.fen, payload.pgn);
        if (payload.isCheck) playSound('check', muted);
        else if (payload.san.includes('O-O')) playSound('castle', muted);
        else if (payload.san.includes('=')) playSound('promote', muted);
        else if (payload.san.includes('x')) playSound('capture', muted);
        else playSound('move', muted);

        setPendingDrawFrom(null);
        setGameState((prev) => ({
          ...prev,
          fen: payload.fen,
          pgn: payload.pgn,
          turn: payload.turn,
          clocks: payload.clocks,
          lastMove: payload.lastMove,
        }));
      },
    );

    socket.on('move_rejected', (payload: { reason: string; currentFen: string }) => {
      if (payload.currentFen) {
        setGameState((prev) => ({ ...prev, fen: payload.currentFen }));
      }
      setErrorMsg(payload.reason);
      setTimeout(() => setErrorMsg(null), 2000);
    });

    socket.on(
      'game_over',
      (payload: {
        result: string;
        termination: GameStatus;
        winner: PieceColor | 'draw' | null;
        finalFen: string;
        pgn: string;
      }) => {
        playSound('gameOver', muted);
        syncChessInstance(payload.finalFen, payload.pgn);
        setOpponentDisconnectSec(null);
        setGameState((prev) => ({
          ...prev,
          fen: payload.finalFen,
          pgn: payload.pgn,
          status: payload.termination,
          winner: payload.winner,
        }));
      },
    );

    socket.on('draw_offered', (payload: { fromColor: PieceColor }) => {
      setPendingDrawFrom(payload.fromColor);
    });

    socket.on(
      'opponent_disconnected',
      (payload: { graceSecondsRemaining: number }) => {
        setOpponentDisconnectSec(payload.graceSecondsRemaining);
      },
    );

    socket.on('opponent_reconnected', () => {
      setOpponentDisconnectSec(null);
    });

    socket.on('chat_message', (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-99), msg]);
    });

    return () => {
      clearTimeout(wakeTimer);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [initialRoomId, sessionId, userId, playerName, muted, syncChessInstance]);

  // Lag compensation ping heartbeat (every 5s) + tab-blur telemetry
  useEffect(() => {
    const onBlur = () => {
      blurCountRef.current += 1;
    };
    window.addEventListener('blur', onBlur);
    const pingTimer = setInterval(() => {
      const s = socketRef.current;
      if (!s || !s.connected) return;
      const t0 = performance.now();
      s.emit('ping_heartbeat', () => {
        setPingMs(Math.round(performance.now() - t0));
      });
    }, 5000);
    return () => {
      window.removeEventListener('blur', onBlur);
      clearInterval(pingTimer);
    };
  }, []);

  // Auto-execute queued premove when it becomes our turn
  useEffect(() => {
    const queued = premoveRef.current;
    if (!queued || gameState.status !== 'playing' || gameState.turn !== myColor || !roomId) {
      return;
    }
    setPremove(null);
    const legal = chessRef.current.moves({ verbose: true });
    const match = legal.find((m) => m.from === queued.from && m.to === queued.to);
    if (match) {
      socketRef.current?.emit('make_move', {
        roomId,
        from: queued.from,
        to: queued.to,
        promotion: match.promotion ? 'q' : undefined,
        clientPingMs: pingMs,
        blurCount: blurCountRef.current,
      });
      blurCountRef.current = 0;
    }
  }, [gameState.fen, gameState.turn, gameState.status, myColor, roomId, pingMs]);

  // Smooth local clock interpolation between server moves
  useEffect(() => {
    if (
      gameState.status !== 'playing' ||
      !gameState.timeControl ||
      chessRef.current.history().length === 0
    ) {
      return;
    }

    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const elapsed = now - last;
      last = now;
      setGameState((prev) => {
        if (prev.status !== 'playing' || !prev.timeControl) return prev;
        const active = prev.turn;
        return {
          ...prev,
          clocks: {
            ...prev.clocks,
            [active]: Math.max(0, prev.clocks[active] - elapsed),
          },
        };
      });
    }, 100);

    return () => clearInterval(timer);
  }, [gameState.status, gameState.timeControl, gameState.turn, gameState.fen]);

  // Countdown opponent disconnect banner
  useEffect(() => {
    if (opponentDisconnectSec === null || opponentDisconnectSec <= 0) return;
    const t = setInterval(() => {
      setOpponentDisconnectSec((s) => (s !== null && s > 0 ? s - 1 : s));
    }, 1000);
    return () => clearInterval(t);
  }, [opponentDisconnectSec]);

  const createRoom = useCallback(
    (timeControl: TimeControl | null, sidePreference: SidePreference): Promise<string> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket) return;
        socket.emit(
          'create_room',
          {
            timeControl,
            sidePreference,
            playerInfo: { sessionId, userId, name: playerName },
          },
          (res: { roomId: string }) => {
            setRoomId(res.roomId);
            resolve(res.roomId);
          },
        );
      });
    },
    [sessionId, userId, playerName],
  );

  const joinRoom = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      setRoomId(normalized);
      setErrorMsg(null);
      socketRef.current?.emit('join_room', {
        roomId: normalized,
        playerInfo: { sessionId, userId, name: playerName },
      });
    },
    [sessionId, userId, playerName],
  );

  const makeMove = useCallback(
    (from: string, to: string, promotion?: PromotionPiece): boolean => {
      if (!roomId || gameState.status !== 'playing' || gameState.turn !== myColor) {
        return false;
      }
      socketRef.current?.emit('make_move', {
        roomId,
        from,
        to,
        promotion,
        clientPingMs: pingMs,
        blurCount: blurCountRef.current,
      });
      blurCountRef.current = 0;
      return true;
    },
    [roomId, gameState.status, gameState.turn, myColor, pingMs],
  );

  const offerDraw = useCallback(() => {
    if (roomId) socketRef.current?.emit('offer_draw', { roomId });
  }, [roomId]);

  const respondDraw = useCallback(
    (accept: boolean) => {
      if (roomId) socketRef.current?.emit('respond_draw', { roomId, accept });
      setPendingDrawFrom(null);
    },
    [roomId],
  );

  const resign = useCallback(() => {
    if (roomId) socketRef.current?.emit('resign', { roomId });
  }, [roomId]);

  const abortGame = useCallback(() => {
    if (roomId) socketRef.current?.emit('abort', { roomId });
  }, [roomId]);

  const requestRematch = useCallback(() => {
    if (roomId) socketRef.current?.emit('request_rematch', { roomId });
  }, [roomId]);

  const sendChat = useCallback(
    (message: string) => {
      if (roomId && message.trim()) {
        socketRef.current?.emit('send_chat', { roomId, message: message.trim() });
      }
    },
    [roomId],
  );

  const flipBoard = useCallback(() => {
    setManualFlipped((f) => !f);
  }, []);

  const setThemeId = useCallback((nextThemeId: string) => {
    setThemeIdState(nextThemeId);
    const current = loadSettings();
    saveSettings({ ...current, themeId: nextThemeId });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      const current = loadSettings();
      saveSettings({ ...current, muted: next });
      return next;
    });
  }, []);

  const getLegalTargets = useCallback(
    (square: string): Array<{ square: string; isCapture: boolean }> => {
      if (gameState.status !== 'playing' || gameState.turn !== myColor) return [];
      try {
        const moves = chessRef.current.moves({
          square: square as Square,
          verbose: true,
        });
        return moves.map((m) => ({
          square: m.to,
          isCapture: Boolean(m.captured) || m.flags.includes('e'),
        }));
      } catch {
        return [];
      }
    },
    [gameState.status, gameState.turn, myColor],
  );

  const isPromotionMove = useCallback((from: string, to: string): boolean => {
    try {
      const moves = chessRef.current.moves({
        square: from as Square,
        verbose: true,
      });
      return moves.some((m) => m.to === to && Boolean(m.promotion));
    } catch {
      return false;
    }
  }, []);

  const effectiveOrientation: 'white' | 'black' = useMemo(() => {
    const base: 'white' | 'black' = myColor === 'b' ? 'black' : 'white';
    if (!manualFlipped) return base;
    return base === 'white' ? 'black' : 'white';
  }, [myColor, manualFlipped]);

  const moves = useMemo(() => buildMoveRows(chessRef.current), [gameState.fen]);
  const material = useMemo(() => computeMaterial(chessRef.current), [gameState.fen]);
  const inCheckSquare = useMemo(() => {
    const chess = chessRef.current;
    return chess.inCheck() ? findKingSquare(chess, chess.turn()) : null;
  }, [gameState.fen]);
  const canAbort =
    gameState.status === 'playing' && chessRef.current.history().length < 2;

  return {
    roomId,
    connected,
    isWakingServer,
    errorMsg,
    players,
    myColor,
    gameState: { ...gameState, orientation: effectiveOrientation },
    pendingDrawFrom,
    rematchVotes,
    opponentDisconnectSec,
    chatMessages,
    themeId,
    muted,
    moves,
    material,
    inCheckSquare,
    canAbort,
    premove,
    setPremove,
    pingMs,
    createRoom,
    joinRoom,
    makeMove,
    offerDraw,
    respondDraw,
    resign,
    abortGame,
    requestRematch,
    sendChat,
    flipBoard,
    setThemeId,
    toggleMute,
    getLegalTargets,
    isPromotionMove,
  };
}
