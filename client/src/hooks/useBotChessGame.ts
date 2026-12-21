import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  BOT_LEVELS,
  type BotLevelConfig,
  type GameStatus,
  type LocalGameState,
  type MaterialSummary,
  type MoveRow,
  type PieceColor,
  type PieceType,
  type PromotionPiece,
  type SidePreference,
  type TimeControl,
} from '../types/chess';
import { playSound } from '../lib/sound';
import { loadSettings, saveSettings } from '../lib/storage';
import { saveCompletedGameApi } from '../lib/api';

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

function resolvePlayerColor(pref: SidePreference): PieceColor {
  if (pref === 'white') return 'w';
  if (pref === 'black') return 'b';
  return Math.random() < 0.5 ? 'w' : 'b';
}

function findKingSquare(chess: Chess, color: PieceColor): string | null {
  const board = chess.board();
  for (const row of board) {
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

function detectEndgame(
  chess: Chess,
  mover: PieceColor,
): { status: GameStatus; winner: PieceColor | 'draw' | null } {
  if (chess.isCheckmate()) return { status: 'checkmate', winner: mover };
  if (chess.isStalemate()) return { status: 'stalemate', winner: 'draw' };
  if (chess.isThreefoldRepetition()) return { status: 'draw_repetition', winner: 'draw' };
  if (chess.isInsufficientMaterial()) return { status: 'draw_insufficient', winner: 'draw' };
  if (chess.isDraw()) return { status: 'draw_50_move', winner: 'draw' };
  return { status: 'playing', winner: null };
}

export interface UseBotChessOptions {
  playerId: string | null;
  playerName: string;
}

export function useBotChessGame({ playerId, playerName }: UseBotChessOptions) {
  const initialSettings = useMemo(() => loadSettings(), []);
  const chessRef = useRef<Chess>(new Chess());
  const workerRef = useRef<Worker | null>(null);
  const botTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedGameRef = useRef(false);

  const [botLevel, setBotLevel] = useState<BotLevelConfig>(BOT_LEVELS[1]); // Casual default
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [themeId, setThemeIdState] = useState(initialSettings.themeId);
  const [muted, setMuted] = useState(initialSettings.muted);

  const [gameState, setGameState] = useState<LocalGameState>(() => ({
    fen: new Chess().fen(),
    pgn: '',
    turn: 'w',
    status: 'playing',
    winner: null,
    lastMove: null,
    orientation: 'white',
    autoFlip: false,
    timeControl: null,
    clocks: { w: 0, b: 0 },
  }));

  const botColor: PieceColor = playerColor === 'w' ? 'b' : 'w';

  const persistIfFinished = useCallback(
    (status: GameStatus, winner: PieceColor | 'draw' | null, pgn: string, fen: string) => {
      if (status === 'playing' || savedGameRef.current) return;
      savedGameRef.current = true;
      const result: '1-0' | '0-1' | '1/2-1/2' =
        winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2';
      const botLabel = `Stockfish (Lvl ${botLevel.level})`;
      void saveCompletedGameApi({
        white_player_id: playerColor === 'w' ? playerId : null,
        black_player_id: playerColor === 'b' ? playerId : null,
        white_name: playerColor === 'w' ? playerName : botLabel,
        black_name: playerColor === 'b' ? playerName : botLabel,
        mode: 'bot',
        time_control: 'untimed',
        result,
        termination: status,
        pgn,
        final_fen: fen,
      });
    },
    [botLevel.level, playerColor, playerId, playerName],
  );

  const applyMoveInternal = useCallback(
    (from: string, to: string, promotion?: PromotionPiece): boolean => {
      const chess = chessRef.current;
      let moveResult;
      try {
        moveResult = chess.move({ from, to, promotion });
      } catch {
        return false;
      }
      if (!moveResult) return false;

      const mover = moveResult.color;
      const nextTurn = chess.turn();
      const endgame = detectEndgame(chess, mover);

      if (endgame.status !== 'playing') {
        playSound('gameOver', muted);
      } else if (chess.inCheck()) {
        playSound('check', muted);
      } else if (moveResult.flags.includes('k') || moveResult.flags.includes('q')) {
        playSound('castle', muted);
      } else if (moveResult.promotion) {
        playSound('promote', muted);
      } else if (moveResult.captured) {
        playSound('capture', muted);
      } else {
        playSound('move', muted);
      }

      const nextFen = chess.fen();
      const nextPgn = chess.pgn();
      setGameState((prev) => ({
        ...prev,
        fen: nextFen,
        pgn: nextPgn,
        turn: nextTurn,
        status: endgame.status,
        winner: endgame.winner,
        lastMove: { from: moveResult.from, to: moveResult.to },
      }));

      persistIfFinished(endgame.status, endgame.winner, nextPgn, nextFen);
      return true;
    },
    [muted, persistIfFinished],
  );

  // Initialize Stockfish Web Worker
  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    try {
      const worker = new Worker('/stockfish/stockfish.js');
      worker.postMessage('uci');
      workerRef.current = worker;
      return () => {
        worker.terminate();
        workerRef.current = null;
      };
    } catch {
      // Fallback handled in bot turn effect
    }
  }, []);

  // Trigger Stockfish move when it is bot's turn
  useEffect(() => {
    if (gameState.status !== 'playing' || gameState.turn !== botColor) {
      return;
    }

    setIsBotThinking(true);
    const turnStartedAt = Date.now();
    const minDelayMs = 350;

    const scheduleBotMove = (uciMove: string) => {
      const elapsed = Date.now() - turnStartedAt;
      const waitMs = Math.max(0, minDelayMs - elapsed);
      botTimeoutRef.current = setTimeout(() => {
        setIsBotThinking(false);
        const from = uciMove.slice(0, 2);
        const to = uciMove.slice(2, 4);
        const promo = uciMove.length > 4 ? (uciMove[4] as PromotionPiece) : undefined;
        applyMoveInternal(from, to, promo);
      }, waitMs);
    };

    const worker = workerRef.current;
    if (!worker) {
      // Fallback if Web Worker unavailable (e.g. jsdom)
      const moves = chessRef.current.moves({ verbose: true });
      if (moves.length > 0) {
        const pick = moves[Math.floor(Math.random() * moves.length)];
        scheduleBotMove(`${pick.from}${pick.to}${pick.promotion ?? ''}`);
      } else {
        setIsBotThinking(false);
      }
      return () => {
        if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
      };
    }

    const onMessage = (e: MessageEvent<string>) => {
      const line = typeof e.data === 'string' ? e.data : '';
      if (line.startsWith('bestmove ')) {
        const token = line.split(' ')[1];
        if (token && token !== '(none)') {
          scheduleBotMove(token);
        } else {
          setIsBotThinking(false);
        }
      }
    };

    worker.addEventListener('message', onMessage);
    worker.postMessage(`setoption name Skill Level value ${botLevel.skillLevel}`);
    worker.postMessage(`position fen ${gameState.fen}`);
    worker.postMessage(`go depth ${botLevel.depth}`);

    return () => {
      worker.removeEventListener('message', onMessage);
      if (botTimeoutRef.current) {
        clearTimeout(botTimeoutRef.current);
        botTimeoutRef.current = null;
      }
    };
  }, [
    gameState.status,
    gameState.turn,
    gameState.fen,
    botColor,
    botLevel.skillLevel,
    botLevel.depth,
    applyMoveInternal,
  ]);

  const makeMove = useCallback(
    (from: string, to: string, promotion?: PromotionPiece): boolean => {
      if (gameState.status !== 'playing' || gameState.turn !== playerColor) {
        return false;
      }
      return applyMoveInternal(from, to, promotion);
    },
    [gameState.status, gameState.turn, playerColor, applyMoveInternal],
  );

  const startNewBotGame = useCallback(
    (level: BotLevelConfig, sidePref: SidePreference, _tc: TimeControl | null = null) => {
      if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current);
      setIsBotThinking(false);
      savedGameRef.current = false;
      const resolved = resolvePlayerColor(sidePref);
      setBotLevel(level);
      setPlayerColor(resolved);
      chessRef.current = new Chess();
      setGameState({
        fen: chessRef.current.fen(),
        pgn: '',
        turn: 'w',
        status: 'playing',
        winner: null,
        lastMove: null,
        orientation: resolved === 'w' ? 'white' : 'black',
        autoFlip: false,
        timeControl: null,
        clocks: { w: 0, b: 0 },
      });
    },
    [],
  );

  const undoMove = useCallback((): boolean => {
    if (gameState.status !== 'playing' || isBotThinking) return false;
    const chess = chessRef.current;
    // Undo bot move + player move if possible
    if (chess.history().length < 2 && chess.turn() === playerColor) return false;
    if (chess.turn() === playerColor) {
      chess.undo();
      chess.undo();
    } else {
      chess.undo();
    }
    const history = chess.history({ verbose: true });
    const prev = history.at(-1) ?? null;
    setGameState((s) => ({
      ...s,
      fen: chess.fen(),
      pgn: chess.pgn(),
      turn: chess.turn(),
      lastMove: prev ? { from: prev.from, to: prev.to } : null,
    }));
    return true;
  }, [gameState.status, isBotThinking, playerColor]);

  const resign = useCallback(() => {
    if (gameState.status !== 'playing') return;
    playSound('gameOver', muted);
    const winner = botColor;
    setGameState((prev) => {
      persistIfFinished('resigned', winner, prev.pgn, prev.fen);
      return { ...prev, status: 'resigned', winner };
    });
  }, [gameState.status, muted, botColor, persistIfFinished]);

  const flipBoard = useCallback(() => {
    setGameState((prev) => ({
      ...prev,
      orientation: prev.orientation === 'white' ? 'black' : 'white',
    }));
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
      if (gameState.status !== 'playing' || gameState.turn !== playerColor) return [];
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
    [gameState.status, gameState.turn, playerColor],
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

  const moves = useMemo(() => buildMoveRows(chessRef.current), [gameState.fen]);
  const material = useMemo(() => computeMaterial(chessRef.current), [gameState.fen]);
  const inCheckSquare = useMemo(() => {
    const chess = chessRef.current;
    return chess.inCheck() ? findKingSquare(chess, chess.turn()) : null;
  }, [gameState.fen]);

  return {
    gameState,
    botLevel,
    playerColor,
    isBotThinking,
    themeId,
    muted,
    moves,
    material,
    inCheckSquare,
    makeMove,
    startNewBotGame,
    undoMove,
    resign,
    flipBoard,
    setThemeId,
    toggleMute,
    getLegalTargets,
    isPromotionMove,
  };
}
