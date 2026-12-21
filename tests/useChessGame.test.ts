import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChessGame } from '../client/src/hooks/useChessGame';
import { formatClock } from '../client/src/lib/timeControls';

describe('useChessGame', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('validates legal moves and rejects illegal moves without switching turns', () => {
    const { result } = renderHook(() => useChessGame());

    expect(result.current.gameState.turn).toBe('w');

    let moved = false;
    act(() => {
      moved = result.current.makeMove('e2', 'e5'); // illegal
    });
    expect(moved).toBe(false);
    expect(result.current.gameState.turn).toBe('w');
    expect(result.current.gameState.lastMove).toBeNull();

    act(() => {
      moved = result.current.makeMove('e2', 'e4'); // legal
    });
    expect(moved).toBe(true);
    expect(result.current.gameState.turn).toBe('b');
    expect(result.current.gameState.lastMove).toEqual({ from: 'e2', to: 'e4' });
  });

  it('supports kingside castling', () => {
    const { result } = renderHook(() => useChessGame());
    const sequence: Array<[string, string]> = [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['g1', 'f3'],
      ['b8', 'c6'],
      ['f1', 'e2'],
      ['g8', 'f6'],
      ['e1', 'g1'], // O-O
    ];

    for (const [from, to] of sequence) {
      act(() => {
        expect(result.current.makeMove(from, to)).toBe(true);
      });
    }

    expect(result.current.moves[3].white).toBe('O-O');
  });

  it('supports en passant capture', () => {
    const { result } = renderHook(() => useChessGame());
    const sequence: Array<[string, string]> = [
      ['e2', 'e4'],
      ['a7', 'a6'],
      ['e4', 'e5'],
      ['d7', 'd5'],
      ['e5', 'd6'], // en passant
    ];

    for (const [from, to] of sequence) {
      act(() => {
        expect(result.current.makeMove(from, to)).toBe(true);
      });
    }

    expect(result.current.material.capturedByWhite).toEqual(['p']);
    expect(result.current.material.whiteAdvantage).toBe(1);
  });

  it('supports pawn promotion', () => {
    const { result } = renderHook(() => useChessGame());
    const sequence: Array<[string, string]> = [
      ['a2', 'a4'],
      ['b7', 'b5'],
      ['a4', 'b5'],
      ['a7', 'a6'],
      ['b5', 'a6'],
      ['b8', 'c6'],
      ['a6', 'a7'],
      ['c6', 'b8'],
    ];

    for (const [from, to] of sequence) {
      act(() => {
        expect(result.current.makeMove(from, to)).toBe(true);
      });
    }

    expect(result.current.isPromotionMove('a7', 'b8')).toBe(true);

    act(() => {
      expect(result.current.makeMove('a7', 'b8', 'q')).toBe(true);
    });

    expect(result.current.moves[4].white).toBe('axb8=Q');
  });

  it('detects checkmate (Fools Mate)', () => {
    const { result } = renderHook(() => useChessGame());
    const sequence: Array<[string, string]> = [
      ['f2', 'f3'],
      ['e7', 'e5'],
      ['g2', 'g4'],
      ['d8', 'h4'],
    ];

    for (const [from, to] of sequence) {
      act(() => {
        expect(result.current.makeMove(from, to)).toBe(true);
      });
    }

    expect(result.current.gameState.status).toBe('checkmate');
    expect(result.current.gameState.winner).toBe('b');
    expect(result.current.inCheckSquare).toBe('e1');
  });

  it('detects threefold repetition', () => {
    const { result } = renderHook(() => useChessGame());
    const cycle: Array<[string, string]> = [
      ['g1', 'f3'],
      ['g8', 'f6'],
      ['f3', 'g1'],
      ['f6', 'g8'],
    ];

    for (let i = 0; i < 2; i++) {
      for (const [from, to] of cycle) {
        act(() => {
          expect(result.current.makeMove(from, to)).toBe(true);
        });
      }
    }

    expect(result.current.gameState.status).toBe('draw_repetition');
    expect(result.current.gameState.winner).toBe('draw');
  });

  it('supports undo, resign, and draw agreement', () => {
    const { result } = renderHook(() => useChessGame());

    act(() => {
      result.current.makeMove('e2', 'e4');
    });
    expect(result.current.gameState.turn).toBe('b');

    act(() => {
      expect(result.current.undoMove()).toBe(true);
    });
    expect(result.current.gameState.turn).toBe('w');
    expect(result.current.moves).toHaveLength(0);

    act(() => {
      result.current.resign();
    });
    expect(result.current.gameState.status).toBe('resigned');
    expect(result.current.gameState.winner).toBe('b');

    act(() => {
      result.current.resetGame(null);
      result.current.acceptDraw();
    });
    expect(result.current.gameState.status).toBe('draw_agreement');
    expect(result.current.gameState.winner).toBe('draw');
  });

  it('starts clocks after White first move, adds increment, and handles timeout', () => {
    const { result } = renderHook(() => useChessGame());

    act(() => {
      result.current.resetGame({ initialMs: 10_000, incrementMs: 2_000 });
    });

    // Clock must not tick before White's first move
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(result.current.gameState.clocks.w).toBe(10_000);

    // White makes first move -> gets +2s increment, Black's clock starts
    act(() => {
      result.current.makeMove('e2', 'e4');
    });
    expect(result.current.gameState.clocks.w).toBe(12_000);

    act(() => {
      vi.advanceTimersByTime(3_000);
    });
    expect(result.current.gameState.clocks.b).toBeLessThanOrEqual(7_000);

    // Advance until Black times out
    act(() => {
      vi.advanceTimersByTime(8_000);
    });
    expect(result.current.gameState.status).toBe('timeout');
    expect(result.current.gameState.winner).toBe('w');
  });

  it('auto-saves and restores game state from localStorage', () => {
    const { result, unmount } = renderHook(() => useChessGame());

    act(() => {
      result.current.resetGame({ initialMs: 60_000, incrementMs: 0 });
      result.current.makeMove('d2', 'd4');
      result.current.setThemeId('walnut');
      result.current.toggleMute();
    });

    const savedFen = result.current.gameState.fen;
    unmount();

    const { result: restored } = renderHook(() => useChessGame());
    expect(restored.current.gameState.fen).toBe(savedFen);
    expect(restored.current.gameState.turn).toBe('b');
    expect(restored.current.themeId).toBe('walnut');
    expect(restored.current.muted).toBe(true);
  });

  it('formats clocks as MM:SS and switches to SS.d under 20s', () => {
    expect(formatClock(65_000)).toBe('01:05');
    expect(formatClock(20_000)).toBe('00:20');
    expect(formatClock(19_900)).toBe('19.9');
    expect(formatClock(500)).toBe('0.5');
    expect(formatClock(0)).toBe('0.0');
  });

  it('supports queenside castling', () => {
    const { result } = renderHook(() => useChessGame());
    const sequence: Array<[string, string]> = [
      ['d2', 'd4'],
      ['d7', 'd5'],
      ['b1', 'c3'],
      ['b8', 'c6'],
      ['c1', 'f4'],
      ['c8', 'f5'],
      ['d1', 'd2'],
      ['d8', 'd7'],
      ['e1', 'c1'], // O-O-O
    ];

    for (const [from, to] of sequence) {
      act(() => {
        expect(result.current.makeMove(from, to)).toBe(true);
      });
    }

    expect(result.current.moves[4].white).toBe('O-O-O');
  });

  it('detects stalemate', () => {
    // Fastest stalemate (Sam Loyd, 10 moves)
    const { result } = renderHook(() => useChessGame());
    const sequence: Array<[string, string]> = [
      ['e2', 'e3'],
      ['a7', 'a5'],
      ['d1', 'h5'],
      ['a8', 'a6'],
      ['h5', 'a5'],
      ['h7', 'h5'],
      ['h2', 'h4'],
      ['a6', 'h6'],
      ['a5', 'c7'],
      ['f7', 'f6'],
      ['c7', 'd7'],
      ['e8', 'f7'],
      ['d7', 'b7'],
      ['d8', 'd3'],
      ['b7', 'b8'],
      ['d3', 'h7'],
      ['b8', 'c8'],
      ['f7', 'g6'],
      ['c8', 'e6'],
    ];

    for (const [from, to] of sequence) {
      act(() => {
        expect(result.current.makeMove(from, to)).toBe(true);
      });
    }

    expect(result.current.gameState.status).toBe('stalemate');
    expect(result.current.gameState.winner).toBe('draw');
  });

  it('detects insufficient material and 50-move rule from restored positions', () => {
    // K + B vs K + P -> White captures last pawn leaving K + B vs K (insufficient material)
    localStorage.setItem(
      'chess_l1_game_state_v1',
      JSON.stringify({
        fen: '4k3/8/8/8/8/8/4p3/3BK3 w - - 0 1',
        pgn: '',
        turn: 'w',
        status: 'playing',
        winner: null,
        lastMove: null,
        orientation: 'white',
        autoFlip: false,
        timeControl: null,
        clocks: { w: 0, b: 0 },
      }),
    );

    const { result, unmount } = renderHook(() => useChessGame());
    act(() => {
      expect(result.current.makeMove('d1', 'e2')).toBe(true);
    });
    expect(result.current.gameState.status).toBe('draw_insufficient');
    expect(result.current.gameState.winner).toBe('draw');
    unmount();

    // 50-move rule: halfmove clock at 99 -> 100
    localStorage.setItem(
      'chess_l1_game_state_v1',
      JSON.stringify({
        fen: '4k3/8/8/8/8/8/8/R3K3 w - - 99 80',
        pgn: '',
        turn: 'w',
        status: 'playing',
        winner: null,
        lastMove: null,
        orientation: 'white',
        autoFlip: false,
        timeControl: null,
        clocks: { w: 0, b: 0 },
      }),
    );

    const { result: result50 } = renderHook(() => useChessGame());
    act(() => {
      expect(result50.current.makeMove('a1', 'a2')).toBe(true);
    });
    expect(result50.current.gameState.status).toBe('draw_50_move');
    expect(result50.current.gameState.winner).toBe('draw');
  });

  it('declares draw on timeout when opponent has insufficient mating material', () => {
    // White has K + N (insufficient to mate), Black has K + Q and runs out of time
    localStorage.setItem(
      'chess_l1_game_state_v1',
      JSON.stringify({
        fen: '4k3/8/8/8/8/8/8/2N1K3 b - - 1 1',
        pgn: '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/3NK3 w - - 0 1"]\n\n1. Nc3',
        turn: 'b',
        status: 'playing',
        winner: null,
        lastMove: null,
        orientation: 'white',
        autoFlip: false,
        timeControl: { initialMs: 5_000, incrementMs: 0 },
        clocks: { w: 5_000, b: 500 },
      }),
    );

    const { result } = renderHook(() => useChessGame());
    act(() => {
      vi.advanceTimersByTime(1_000);
    });

    expect(result.current.gameState.status).toBe('timeout');
    expect(result.current.gameState.winner).toBe('draw');
  });

  it('freezes clock when paused and flips orientation when autoFlip is enabled', () => {
    const { result } = renderHook(() => useChessGame());

    act(() => {
      result.current.resetGame({ initialMs: 10_000, incrementMs: 0 });
      result.current.toggleAutoFlip();
    });
    expect(result.current.gameState.autoFlip).toBe(true);
    expect(result.current.gameState.orientation).toBe('white');

    act(() => {
      result.current.makeMove('e2', 'e4');
    });
    expect(result.current.gameState.orientation).toBe('black');

    const blackBeforePause = result.current.gameState.clocks.b;
    act(() => {
      result.current.togglePause();
    });
    expect(result.current.isPaused).toBe(true);

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(result.current.gameState.clocks.b).toBe(blackBeforePause);

    act(() => {
      result.current.togglePause();
    });
    expect(result.current.isPaused).toBe(false);
  });
});
