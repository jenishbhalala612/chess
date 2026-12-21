import { useCallback, useEffect, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { ArrowLeft, Flame, Puzzle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchNextPuzzleApi, submitPuzzleAttemptApi } from '../lib/api';
import { playSound } from '../lib/sound';
import { getThemeById } from '../lib/themes';
import { loadSettings } from '../lib/storage';
import type { PromotionPiece, PuzzleItem } from '../types/chess';
import { ChessBoardPanel } from './ChessBoardPanel';

const THEMES = ['All', 'Fork', 'Pin', 'Skewer', 'Back-Rank Mate', 'Mate in 2'];

export function PuzzlesView({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const theme = getThemeById(loadSettings().themeId);
  const muted = loadSettings().muted;

  const chessRef = useRef<Chess>(new Chess());
  const [selectedTheme, setSelectedTheme] = useState('All');
  const [puzzle, setPuzzle] = useState<PuzzleItem | null>(null);
  const [fen, setFen] = useState(new Chess().fen());
  const [moveIndex, setMoveIndex] = useState(1);
  const [userRating, setUserRating] = useState(1200);
  const [streak, setStreak] = useState({ streak: 0, best_streak: 0 });
  const [statusMsg, setStatusMsg] = useState('Find the best move!');
  const [solved, setSolved] = useState(false);
  const [failed, setFailed] = useState(false);

  const loadPuzzle = useCallback(
    async (excludeId?: string) => {
      const res = await fetchNextPuzzleApi({
        theme: selectedTheme === 'All' ? undefined : selectedTheme,
        userId: user.id ?? user.sessionId,
        excludeId,
      });
      if (!res) return;
      const p = res.puzzle;
      const c = new Chess(p.fen);
      // Auto-play opponent setup move moves[0]
      if (p.moves[0]) {
        c.move({
          from: p.moves[0].slice(0, 2),
          to: p.moves[0].slice(2, 4),
          promotion: p.moves[0].length > 4 ? p.moves[0][4] : undefined,
        });
      }
      chessRef.current = c;
      setPuzzle(p);
      setFen(c.fen());
      setMoveIndex(1);
      setUserRating(res.userRating);
      setStreak(res.streak);
      setSolved(false);
      setFailed(false);
      setStatusMsg(c.turn() === 'w' ? 'White to move' : 'Black to move');
    },
    [selectedTheme, user.id, user.sessionId],
  );

  useEffect(() => {
    void loadPuzzle();
  }, [loadPuzzle]);

  const handleMove = (from: string, to: string, promotion?: PromotionPiece): boolean => {
    if (!puzzle || solved || failed) return false;
    const expectedUci = puzzle.moves[moveIndex];
    const playedUci = `${from}${to}${promotion ?? ''}`;
    const chess = chessRef.current;

    // Validate legality first
    let moveObj;
    try {
      moveObj = chess.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!moveObj) return false;

    const matchesExpected =
      playedUci === expectedUci ||
      (expectedUci.length === 5 && `${from}${to}` === expectedUci.slice(0, 4));

    if (!matchesExpected) {
      chess.undo();
      setFailed(true);
      setStatusMsg(`Incorrect! Expected ${expectedUci}.`);
      void submitPuzzleAttemptApi({
        userId: user.id ?? user.sessionId,
        username: user.name,
        puzzleRating: puzzle.rating,
        solved: false,
      }).then((r) => {
        if (r) {
          setUserRating(r.rating);
          setStreak(r.streak);
        }
      });
      return false;
    }

    playSound('move', muted);
    const nextIdx = moveIndex + 1;

    if (nextIdx >= puzzle.moves.length) {
      setFen(chess.fen());
      setSolved(true);
      setStatusMsg('Puzzle Solved!');
      playSound('gameOver', muted);
      void submitPuzzleAttemptApi({
        userId: user.id ?? user.sessionId,
        username: user.name,
        puzzleRating: puzzle.rating,
        solved: true,
      }).then((r) => {
        if (r) {
          setUserRating(r.rating);
          setStreak(r.streak);
        }
      });
      return true;
    }

    // Auto-play opponent response after brief delay
    setFen(chess.fen());
    setTimeout(() => {
      const reply = puzzle.moves[nextIdx];
      if (reply) {
        chess.move({
          from: reply.slice(0, 2),
          to: reply.slice(2, 4),
          promotion: reply.length > 4 ? reply[4] : undefined,
        });
        setFen(chess.fen());
        setMoveIndex(nextIdx + 1);
      }
    }, 300);

    return true;
  };

  const getLegalTargets = (square: string) => {
    if (solved || failed) return [];
    try {
      return chessRef.current
        .moves({ square: square as Square, verbose: true })
        .map((m) => ({ square: m.to, isCapture: Boolean(m.captured) }));
    } catch {
      return [];
    }
  };

  const isPromotionMove = (from: string, to: string) => {
    try {
      return chessRef.current
        .moves({ square: from as Square, verbose: true })
        .some((m) => m.to === to && Boolean(m.promotion));
    } catch {
      return false;
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto p-3 sm:p-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white mb-3 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Hub</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <div className="flex justify-center">
          <ChessBoardPanel
            fen={fen}
            turn={chessRef.current.turn()}
            orientation={chessRef.current.turn() === 'w' ? 'white' : 'black'}
            lastMove={null}
            inCheckSquare={null}
            isPlaying={!solved && !failed}
            isPaused={false}
            theme={theme}
            getLegalTargets={getLegalTargets}
            isPromotionMove={isPromotionMove}
            onMove={handleMove}
          />
        </div>

        <aside className="rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
            <div className="flex items-center gap-2">
              <Puzzle className="w-4 h-4 text-violet-400" />
              <h2 className="text-base font-bold text-[var(--text-primary)]">Tactical Puzzles</h2>
            </div>
            <div className="flex items-center gap-1 text-xs text-amber-300 font-semibold">
              <Flame className="w-3.5 h-3.5" />
              <span>{streak.streak}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="p-2 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <div className="text-[10px] text-[var(--text-muted)] uppercase">Your Rating</div>
              <div className="text-base font-bold text-violet-300">{userRating}</div>
            </div>
            <div className="p-2 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <div className="text-[10px] text-[var(--text-muted)] uppercase">Puzzle Rating</div>
              <div className="text-base font-bold text-[var(--text-primary)]">{puzzle?.rating ?? 1200}</div>
            </div>
          </div>

          <div>
            <p className="text-xs text-[var(--text-secondary)] mb-1.5">Theme Filter</p>
            <div className="flex flex-wrap gap-1.5">
              {THEMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTheme(t)}
                  className={`px-2.5 py-1 rounded text-xs border cursor-pointer ${
                    selectedTheme === t
                      ? 'bg-violet-500/20 border-violet-500 text-violet-200'
                      : 'bg-neutral-950 border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`px-3 py-2.5 rounded-[4px] text-xs font-medium border ${
              solved
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                : failed
                  ? 'bg-red-500/15 border-red-500/50 text-red-200'
                  : 'bg-neutral-950 border-[var(--border-hairline)] text-[var(--text-primary)]'
            }`}
          >
            {puzzle?.title}: {statusMsg}
          </div>

          <button
            type="button"
            onClick={() => void loadPuzzle(puzzle?.id)}
            className="w-full py-2.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-white text-sm font-semibold cursor-pointer"
          >
            Next Puzzle
          </button>
        </aside>
      </div>
    </div>
  );
}
