import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Sparkles,
} from 'lucide-react';
import { ChessBoardPanel } from './ChessBoardPanel';
import { getThemeById } from '../lib/themes';
import { loadSettings } from '../lib/storage';
import type { SavedGameRecord } from '../types/chess';

interface ReplayViewerProps {
  game: SavedGameRecord;
  onBack: () => void;
  onReview?: () => void;
}

export function ReplayViewer({ game, onBack, onReview }: ReplayViewerProps) {
  const [ply, setPly] = useState(0);
  const [copiedPgn, setCopiedPgn] = useState(false);
  const theme = getThemeById(loadSettings().themeId);

  const snapshots = useMemo(() => {
    const loader = new Chess();
    if (game.pgn) {
      try {
        loader.loadPgn(game.pgn);
      } catch {
        // ignore
      }
    }
    const verboseMoves = loader.history({ verbose: true });
    const replay = new Chess();
    const list: Array<{ fen: string; lastMove: { from: string; to: string } | null; san?: string }> = [
      { fen: replay.fen(), lastMove: null },
    ];
    for (const m of verboseMoves) {
      replay.move(m);
      list.push({
        fen: replay.fen(),
        lastMove: { from: m.from, to: m.to },
        san: m.san,
      });
    }
    return list;
  }, [game.pgn]);

  const current = snapshots[ply] ?? snapshots[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
      else if (e.key === 'ArrowRight') setPly((p) => Math.min(snapshots.length - 1, p + 1));
      else if (e.key === 'Home') setPly(0);
      else if (e.key === 'End') setPly(snapshots.length - 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snapshots.length]);

  const copyPgn = async () => {
    try {
      await navigator.clipboard.writeText(game.pgn || game.final_fen);
      setCopiedPgn(true);
      setTimeout(() => setCopiedPgn(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Profile</span>
        </button>
        <div className="text-xs text-[var(--text-secondary)]">
          {game.white_name} vs {game.black_name} ({game.result})
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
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
          />
        </div>

        <div className="rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex flex-col gap-3">
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            Replay ({ply} / {snapshots.length - 1})
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              aria-label="First move"
              onClick={() => setPly(0)}
              disabled={ply === 0}
              className="py-2 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-40 flex justify-center cursor-pointer"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Previous move"
              onClick={() => setPly((p) => Math.max(0, p - 1))}
              disabled={ply === 0}
              className="py-2 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-40 flex justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next move"
              onClick={() => setPly((p) => Math.min(snapshots.length - 1, p + 1))}
              disabled={ply >= snapshots.length - 1}
              className="py-2 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-40 flex justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Last move"
              onClick={() => setPly(snapshots.length - 1)}
              disabled={ply >= snapshots.length - 1}
              className="py-2 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-40 flex justify-center cursor-pointer"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void copyPgn()}
            className="inline-flex items-center justify-center gap-1.5 py-2 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs text-[var(--text-primary)] cursor-pointer"
          >
            {copiedPgn ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedPgn ? 'Copied PGN' : 'Copy PGN'}</span>
          </button>

          {onReview && (
            <button
              type="button"
              onClick={onReview}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-xs font-semibold text-white cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Analyze (Game Review)</span>
            </button>
          )}

          <p className="text-[11px] text-[var(--text-muted)]">
            Tip: Use Left/Right arrow keys to step through moves.
          </p>
        </div>
      </div>
    </div>
  );
}
