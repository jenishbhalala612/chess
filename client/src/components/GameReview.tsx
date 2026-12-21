import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowLeft, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { ChessBoardPanel } from './ChessBoardPanel';
import { getThemeById } from '../lib/themes';
import { loadSettings } from '../lib/storage';
import type { SavedGameRecord } from '../types/chess';

type MoveClass = 'Best' | 'Good' | 'Inaccuracy' | 'Mistake' | 'Blunder';

interface PlyAnalysis {
  ply: number;
  fen: string;
  san?: string;
  playedUci?: string;
  lastMove: { from: string; to: string } | null;
  evalCp: number; // White perspective centipawns
  mateIn?: number | null;
  bestMoveUci?: string;
  classification?: MoveClass;
}

function classifyDelta(cpLoss: number): MoveClass {
  if (cpLoss <= 15) return 'Best';
  if (cpLoss <= 50) return 'Good';
  if (cpLoss <= 120) return 'Inaccuracy';
  if (cpLoss <= 250) return 'Mistake';
  return 'Blunder';
}

const CLASS_STYLE: Record<MoveClass, string> = {
  Best: 'bg-emerald-500/20 text-emerald-300',
  Good: 'bg-sky-500/20 text-sky-300',
  Inaccuracy: 'bg-amber-500/20 text-amber-300',
  Mistake: 'bg-orange-500/20 text-orange-300',
  Blunder: 'bg-red-500/20 text-red-300',
};

export function GameReview({
  game,
  onBack,
}: {
  game: SavedGameRecord;
  onBack: () => void;
}) {
  const theme = getThemeById(loadSettings().themeId);
  const [ply, setPly] = useState(0);
  const [progress, setProgress] = useState(0);

  const basePlies = useMemo(() => {
    const loader = new Chess();
    if (game.pgn) {
      try {
        loader.loadPgn(game.pgn);
      } catch {
        // ignore
      }
    }
    const moves = loader.history({ verbose: true });
    const replay = new Chess();
    const out: PlyAnalysis[] = [
      { ply: 0, fen: replay.fen(), lastMove: null, evalCp: 20 },
    ];
    moves.forEach((m, idx) => {
      replay.move(m);
      out.push({
        ply: idx + 1,
        fen: replay.fen(),
        san: m.san,
        playedUci: `${m.from}${m.to}`,
        lastMove: { from: m.from, to: m.to },
        evalCp: 0,
      });
    });
    return out;
  }, [game.pgn]);

  const [analyses, setAnalyses] = useState<PlyAnalysis[]>(basePlies);

  // Run Stockfish Web Worker evaluation across every ply
  useEffect(() => {
    setAnalyses(basePlies);
    setProgress(0);

    if (typeof Worker === 'undefined' || basePlies.length <= 1) {
      setProgress(100);
      return;
    }

    let cancelled = false;
    let worker: Worker | null = null;
    try {
      worker = new Worker('/stockfish/stockfish.js');
    } catch {
      setProgress(100);
      return;
    }

    const results = [...basePlies];
    let idx = 0;
    let latestCp = 0;
    let latestMate: number | null = null;

    const evaluateNext = () => {
      if (cancelled || idx >= results.length) {
        if (!cancelled) {
          // Classify moves based on centipawn loss
          for (let i = 1; i < results.length; i++) {
            const prev = results[i - 1];
            const curr = results[i];
            const whiteMoved = i % 2 === 1;
            const loss = whiteMoved
              ? Math.max(0, prev.evalCp - curr.evalCp)
              : Math.max(0, curr.evalCp - prev.evalCp);
            results[i] = {
              ...curr,
              classification:
                prev.bestMoveUci === curr.playedUci ? 'Best' : classifyDelta(loss),
            };
          }
          setAnalyses([...results]);
          setProgress(100);
        }
        worker?.terminate();
        return;
      }

      latestCp = 0;
      latestMate = null;
      worker?.postMessage(`position fen ${results[idx].fen}`);
      worker?.postMessage('go depth 8');
    };

    worker.onmessage = (e: MessageEvent<string>) => {
      if (cancelled) return;
      const line = typeof e.data === 'string' ? e.data : '';
      if (line.includes('score cp ')) {
        const m = line.match(/score cp (-?\d+)/);
        if (m) {
          const raw = Number(m[1]);
          const turnWhite = results[idx].fen.split(' ')[1] === 'w';
          latestCp = turnWhite ? raw : -raw;
          latestMate = null;
        }
      } else if (line.includes('score mate ')) {
        const m = line.match(/score mate (-?\d+)/);
        if (m) {
          const raw = Number(m[1]);
          const turnWhite = results[idx].fen.split(' ')[1] === 'w';
          latestMate = turnWhite ? raw : -raw;
          latestCp = latestMate > 0 ? 1500 : -1500;
        }
      } else if (line.startsWith('bestmove ')) {
        const best = line.split(' ')[1];
        results[idx] = {
          ...results[idx],
          evalCp: latestCp,
          mateIn: latestMate,
          bestMoveUci: best && best !== '(none)' ? best : undefined,
        };
        idx += 1;
        setProgress(Math.round((idx / results.length) * 100));
        setAnalyses([...results]);
        evaluateNext();
      }
    };

    worker.postMessage('uci');
    evaluateNext();

    return () => {
      cancelled = true;
      worker?.terminate();
    };
  }, [basePlies]);

  const accuracy = useMemo(() => {
    let wTotal = 0;
    let wCount = 0;
    let bTotal = 0;
    let bCount = 0;
    for (let i = 1; i < analyses.length; i++) {
      const c = analyses[i].classification;
      const pts =
        c === 'Best' ? 100 : c === 'Good' ? 90 : c === 'Inaccuracy' ? 72 : c === 'Mistake' ? 45 : 15;
      if (i % 2 === 1) {
        wTotal += pts;
        wCount++;
      } else {
        bTotal += pts;
        bCount++;
      }
    }
    return {
      white: wCount ? Math.round(wTotal / wCount) : 100,
      black: bCount ? Math.round(bTotal / bCount) : 100,
    };
  }, [analyses]);

  const current = analyses[ply] ?? analyses[0];
  const prevBest = ply > 0 ? analyses[ply - 1]?.bestMoveUci : undefined;
  const bestMoveArrow: [string, string] | null =
    prevBest && prevBest.length >= 4 ? [prevBest.slice(0, 2), prevBest.slice(2, 4)] : null;

  // Eval bar percentage (clamped -800..+800 cp)
  const clampedCp = Math.max(-800, Math.min(800, current.evalCp));
  const whitePct = Math.round(((clampedCp + 800) / 1600) * 100);
  const evalLabel = current.mateIn
    ? `M${Math.abs(current.mateIn)}`
    : `${current.evalCp >= 0 ? '+' : ''}${(current.evalCp / 100).toFixed(1)}`;

  return (
    <div className="w-full max-w-5xl mx-auto p-3 sm:p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>Stockfish Game Review ({progress}%)</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[28px_minmax(0,1fr)_340px] gap-4 items-start">
        {/* Evaluation Bar */}
        <div className="hidden lg:flex flex-col items-center h-[min(74vh,600px)] w-7 rounded-[4px] overflow-hidden border border-[var(--border-hairline)] bg-neutral-900 relative">
          <div
            className="w-full bg-neutral-100 transition-all duration-300 mt-auto"
            style={{ height: `${whitePct}%` }}
          />
          <span className="absolute top-1.5 text-[10px] font-mono font-bold text-[var(--text-secondary)] mix-blend-difference">
            {evalLabel}
          </span>
        </div>

        <div className="flex justify-center">
          <ChessBoardPanel
            fen={current.fen}
            turn={ply % 2 === 0 ? 'w' : 'b'}
            orientation="white"
            lastMove={current.lastMove}
            inCheckSquare={null}
            isPlaying={false}
            isPaused={false}
            theme={theme}
            getLegalTargets={() => []}
            isPromotionMove={() => false}
            onMove={() => false}
            bestMoveArrow={bestMoveArrow}
          />
        </div>

        <aside className="rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="p-2.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <div className="text-[10px] text-[var(--text-muted)] uppercase">White Accuracy</div>
              <div className="text-lg font-bold text-[var(--text-primary)]">{accuracy.white}%</div>
            </div>
            <div className="p-2.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
              <div className="text-[10px] text-[var(--text-muted)] uppercase">Black Accuracy</div>
              <div className="text-lg font-bold text-[var(--text-primary)]">{accuracy.black}%</div>
            </div>
          </div>

          {/* Clickable SVG Evaluation Graph */}
          <div className="rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-2">
            <div className="text-[10px] text-[var(--text-muted)] mb-1">Evaluation Graph (click ply)</div>
            <svg viewBox="0 0 280 70" className="w-full h-16 cursor-pointer">
              <line x1="0" y1="35" x2="280" y2="35" stroke="#404040" strokeDasharray="3 3" />
              {analyses.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2"
                  points={analyses
                    .map((a, i) => {
                      const x = (i / Math.max(1, analyses.length - 1)) * 280;
                      const norm = Math.max(-600, Math.min(600, a.evalCp));
                      const y = 35 - (norm / 600) * 30;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
              )}
              {analyses.map((a, i) => {
                const x = (i / Math.max(1, analyses.length - 1)) * 280;
                return (
                  <rect
                    key={a.ply}
                    x={Math.max(0, x - 4)}
                    y={0}
                    width={8}
                    height={70}
                    fill="transparent"
                    onClick={() => setPly(i)}
                  />
                );
              })}
            </svg>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPly((p) => Math.max(0, p - 1))}
              disabled={ply === 0}
              className="flex-1 py-2 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-40 flex justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-[var(--text-secondary)]">
              Ply {ply}/{analyses.length - 1} ({evalLabel})
            </span>
            <button
              type="button"
              onClick={() => setPly((p) => Math.min(analyses.length - 1, p + 1))}
              disabled={ply >= analyses.length - 1}
              className="flex-1 py-2 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-40 flex justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-56 overflow-y-auto flex flex-col gap-1 text-xs">
            {analyses.slice(1).map((a) => (
              <button
                key={a.ply}
                type="button"
                onClick={() => setPly(a.ply)}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded text-left cursor-pointer ${
                  ply === a.ply ? 'bg-neutral-800' : 'hover:bg-neutral-900'
                }`}
              >
                <span className="font-mono text-[var(--text-primary)]">
                  {Math.ceil(a.ply / 2)}.{a.ply % 2 === 0 ? '..' : ''} {a.san}
                </span>
                {a.classification && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] ${CLASS_STYLE[a.classification]}`}>
                    {a.classification}
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
