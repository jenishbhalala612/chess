import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import type {
  GameStatus,
  LocalGameState,
  MaterialSummary,
  MoveRow,
  PieceColor,
  PieceType,
  PromotionPiece,
  TimeControl,
} from '../types/chess';
import { playSound } from '../lib/sound';
import { loadGameState, loadSettings, saveGameState, saveSettings } from '../lib/storage';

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

function createInitialState(timeControl: TimeControl | null = null): LocalGameState {
  const initialMs = timeControl ? timeControl.initialMs : 0;
  return {
    fen: new Chess().fen(),
    pgn: '',
    turn: 'w',
    status: 'playing',
    winner: null,
    lastMove: null,
    orientation: 'white',
    autoFlip: false,
    timeControl,
    clocks: { w: initialMs, b: initialMs },
  };
}

function restoreChessFromSaved(saved: LocalGameState): Chess {
  const chess = new Chess();
  if (saved.pgn) {
    try {
      chess.loadPgn(saved.pgn);
      return chess;
    } catch {
      // Fallback to FEN if PGN fails to parse
    }
  }
  try {
    chess.load(saved.fen);
  } catch {
    // Fallback to default starting position
  }
  return chess;
}

function findKingSquare(chess: Chess, color: PieceColor): string | null {
  const board = chess.board();
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const piece = board[r][c];
      if (piece && piece.type === 'k' && piece.color === color) {
        return piece.square;
      }
    }
  }
  return null;
}

function hasSufficientMatingMaterial(chess: Chess, color: PieceColor): boolean {
  const board = chess.board();
  let knights = 0;
  let bishops = 0;
  for (const row of board) {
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
  let whiteScore = 0;
  let blackScore = 0;

  for (const type of Object.keys(STARTING_COUNTS) as Array<Exclude<PieceType, 'k'>>) {
    whiteScore += onBoard.w[type] * PIECE_VALUES[type];
    blackScore += onBoard.b[type] * PIECE_VALUES[type];

    const missingBlack = Math.max(0, STARTING_COUNTS[type] - onBoard.b[type]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(type);

    const missingWhite = Math.max(0, STARTING_COUNTS[type] - onBoard.w[type]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(type);
  }

  capturedByWhite.sort((a, b) => CAPTURE_ORDER[a] - CAPTURE_ORDER[b]);
  capturedByBlack.sort((a, b) => CAPTURE_ORDER[a] - CAPTURE_ORDER[b]);

  const diff = whiteScore - blackScore;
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
  if (chess.isCheckmate()) {
    return { status: 'checkmate', winner: mover };
  }
  if (chess.isStalemate()) {
    return { status: 'stalemate', winner: 'draw' };
  }
  if (chess.isThreefoldRepetition()) {
    return { status: 'draw_repetition', winner: 'draw' };
  }
  if (chess.isInsufficientMaterial()) {
    return { status: 'draw_insufficient', winner: 'draw' };
  }
  if (chess.isDraw()) {
    return { status: 'draw_50_move', winner: 'draw' };
  }
  return { status: 'playing', winner: null };
}

export function useChessGame() {
  const initialSaved = useMemo(() => loadGameState(), []);
  const initialSettings = useMemo(() => loadSettings(), []);

  const chessRef = useRef<Chess>(
    initialSaved ? restoreChessFromSaved(initialSaved) : new Chess(),
  );

  const [gameState, setGameState] = useState<LocalGameState>(
    () => initialSaved ?? createInitialState(null),
  );
  const [isPaused, setIsPaused] = useState(false);
  const [themeId, setThemeIdState] = useState(initialSettings.themeId);
  const [muted, setMuted] = useState(initialSettings.muted);
  const lastTickRef = useRef<number | null>(null);

  const updateAndPersist = useCallback(
    (updater: (prev: LocalGameState) => LocalGameState) => {
      setGameState((prev) => {
        const next = updater(prev);
        saveGameState(next);
        return next;
      });
    },
    [],
  );

  const hasStarted = chessRef.current.history().length > 0;

  // Active clock countdown (starts only after White's first move)
  useEffect(() => {
    if (
      gameState.status !== 'playing' ||
      !gameState.timeControl ||
      isPaused ||
      !hasStarted
    ) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const last = lastTickRef.current ?? now;
      const elapsed = now - last;
      lastTickRef.current = now;

      setGameState((prev) => {
        if (prev.status !== 'playing' || !prev.timeControl) return prev;
        const active = prev.turn;
        const remaining = Math.max(0, prev.clocks[active] - elapsed);
        const nextClocks = { ...prev.clocks, [active]: remaining };

        if (remaining === 0) {
          const opponent: PieceColor = active === 'w' ? 'b' : 'w';
          const canMate = hasSufficientMatingMaterial(chessRef.current, opponent);
          const timedOutState: LocalGameState = {
            ...prev,
            clocks: nextClocks,
            status: 'timeout',
            winner: canMate ? opponent : 'draw',
          };
          saveGameState(timedOutState);
          playSound('gameOver', muted);
          return timedOutState;
        }

        const tickedState: LocalGameState = { ...prev, clocks: nextClocks };
        saveGameState(tickedState);
        return tickedState;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [gameState.status, gameState.timeControl, gameState.turn, isPaused, hasStarted, muted]);

  const makeMove = useCallback(
    (from: string, to: string, promotion?: PromotionPiece): boolean => {
      if (gameState.status !== 'playing' || isPaused) return false;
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

      updateAndPersist((prev) => {
        const nextClocks = { ...prev.clocks };
        if (prev.timeControl) {
          nextClocks[mover] = nextClocks[mover] + prev.timeControl.incrementMs;
        }
        return {
          ...prev,
          fen: chess.fen(),
          pgn: chess.pgn(),
          turn: nextTurn,
          status: endgame.status,
          winner: endgame.winner,
          lastMove: { from: moveResult.from, to: moveResult.to },
          orientation:
            prev.autoFlip && endgame.status === 'playing'
              ? nextTurn === 'w'
                ? 'white'
                : 'black'
              : prev.orientation,
          clocks: nextClocks,
        };
      });

      return true;
    },
    [gameState.status, isPaused, muted, updateAndPersist],
  );

  const undoMove = useCallback((): boolean => {
    if (gameState.status !== 'playing') return false;
    const chess = chessRef.current;
    const undone = chess.undo();
    if (!undone) return false;

    const history = chess.history({ verbose: true });
    const prevMove = history.length > 0 ? history[history.length - 1] : null;
    const nextTurn = chess.turn();

    updateAndPersist((prev) => ({
      ...prev,
      fen: chess.fen(),
      pgn: chess.pgn(),
      turn: nextTurn,
      lastMove: prevMove ? { from: prevMove.from, to: prevMove.to } : null,
      orientation: prev.autoFlip
        ? nextTurn === 'w'
          ? 'white'
          : 'black'
        : prev.orientation,
    }));
    return true;
  }, [gameState.status, updateAndPersist]);

  const resetGame = useCallback(
    (newTimeControl?: TimeControl | null) => {
      const tc =
        newTimeControl === undefined ? gameState.timeControl : newTimeControl;
      chessRef.current = new Chess();
      setIsPaused(false);
      updateAndPersist((prev) => ({
        ...createInitialState(tc),
        autoFlip: prev.autoFlip,
      }));
    },
    [gameState.timeControl, updateAndPersist],
  );

  const resign = useCallback(() => {
    updateAndPersist((prev) => {
      if (prev.status !== 'playing') return prev;
      playSound('gameOver', muted);
      return {
        ...prev,
        status: 'resigned',
        winner: prev.turn === 'w' ? 'b' : 'w',
      };
    });
  }, [muted, updateAndPersist]);

  const acceptDraw = useCallback(() => {
    updateAndPersist((prev) => {
      if (prev.status !== 'playing') return prev;
      playSound('gameOver', muted);
      return {
        ...prev,
        status: 'draw_agreement',
        winner: 'draw',
      };
    });
  }, [muted, updateAndPersist]);

  const flipBoard = useCallback(() => {
    updateAndPersist((prev) => ({
      ...prev,
      orientation: prev.orientation === 'white' ? 'black' : 'white',
    }));
  }, [updateAndPersist]);

  const toggleAutoFlip = useCallback(() => {
    updateAndPersist((prev) => {
      const nextAutoFlip = !prev.autoFlip;
      return {
        ...prev,
        autoFlip: nextAutoFlip,
        orientation: nextAutoFlip
          ? prev.turn === 'w'
            ? 'white'
            : 'black'
          : prev.orientation,
      };
    });
  }, [updateAndPersist]);

  const togglePause = useCallback(() => {
    if (gameState.status !== 'playing' || !gameState.timeControl) return;
    setIsPaused((p) => !p);
  }, [gameState.status, gameState.timeControl]);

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
      if (gameState.status !== 'playing' || isPaused) return [];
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
    [gameState.status, isPaused],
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
    isPaused,
    hasStarted,
    themeId,
    muted,
    moves,
    material,
    inCheckSquare,
    makeMove,
    undoMove,
    resetGame,
    resign,
    acceptDraw,
    flipBoard,
    toggleAutoFlip,
    togglePause,
    setThemeId,
    toggleMute,
    getLegalTargets,
    isPromotionMove,
  };
}
