import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard';
import type { BoardTheme, PieceColor, PromotionPiece } from '../types/chess';

interface ChessBoardPanelProps {
  fen: string;
  turn: PieceColor;
  orientation: 'white' | 'black';
  lastMove: { from: string; to: string } | null;
  inCheckSquare: string | null;
  isPlaying: boolean;
  isPaused: boolean;
  theme: BoardTheme;
  getLegalTargets: (square: string) => Array<{ square: string; isCapture: boolean }>;
  isPromotionMove: (from: string, to: string) => boolean;
  onMove: (from: string, to: string, promotion?: PromotionPiece) => boolean;
  allowPremove?: boolean;
  premove?: { from: string; to: string } | null;
  onSetPremove?: (move: { from: string; to: string } | null) => void;
  bestMoveArrow?: [string, string] | null;
}

const PROMOTION_OPTIONS: Array<{ piece: PromotionPiece; label: string; symbolW: string; symbolB: string }> = [
  { piece: 'q', label: 'Queen', symbolW: '♕', symbolB: '♛' },
  { piece: 'r', label: 'Rook', symbolW: '♖', symbolB: '♜' },
  { piece: 'b', label: 'Bishop', symbolW: '♗', symbolB: '♝' },
  { piece: 'n', label: 'Knight', symbolW: '♘', symbolB: '♞' },
];

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function ChessBoardPanel({
  fen,
  turn,
  orientation,
  lastMove,
  inCheckSquare,
  isPlaying,
  isPaused,
  theme,
  getLegalTargets,
  isPromotionMove,
  onMove,
  allowPremove = false,
  premove = null,
  onSetPremove,
  bestMoveArrow = null,
}: ChessBoardPanelProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);

  useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
  }, [fen, isPlaying]);

  const legalTargets = useMemo(
    () => (selectedSquare ? getLegalTargets(selectedSquare) : []),
    [selectedSquare, getLegalTargets],
  );

  const attemptMove = (from: string, to: string): boolean => {
    if (isPaused) return false;
    if (!isPlaying) {
      if (allowPremove && onSetPremove && from !== to) {
        onSetPremove({ from, to });
        setSelectedSquare(null);
      }
      return false;
    }
    if (isPromotionMove(from, to)) {
      setPendingPromotion({ from, to });
      setSelectedSquare(null);
      return true;
    }
    const ok = onMove(from, to);
    if (ok) setSelectedSquare(null);
    return ok;
  };

  const handleSquareClick = (square: string) => {
    if (isPaused) return;
    if (!isPlaying) {
      if (!allowPremove || !onSetPremove) return;
      if (premove) {
        onSetPremove(null);
        setSelectedSquare(null);
        return;
      }
      if (!selectedSquare) {
        setSelectedSquare(square);
      } else if (selectedSquare === square) {
        setSelectedSquare(null);
      } else {
        onSetPremove({ from: selectedSquare, to: square });
        setSelectedSquare(null);
      }
      return;
    }

    if (selectedSquare === square) {
      setSelectedSquare(null);
      return;
    }

    if (selectedSquare && legalTargets.some((t) => t.square === square)) {
      attemptMove(selectedSquare, square);
      return;
    }

    const targets = getLegalTargets(square);
    if (targets.length > 0) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  };

  const handlePieceDrop = (sourceSquare: string, targetSquare: string): boolean => {
    setSelectedSquare(null);
    return attemptMove(sourceSquare, targetSquare);
  };

  const handlePieceDragBegin = (_piece: string, sourceSquare: string) => {
    if (!isPlaying || isPaused) return;
    const targets = getLegalTargets(sourceSquare);
    if (targets.length > 0) {
      setSelectedSquare(sourceSquare);
    }
  };

  const customSquareStyles = useMemo(() => {
    const styles: Record<string, CSSProperties> = {};

    if (lastMove) {
      styles[lastMove.from] = { backgroundColor: 'rgba(201, 154, 73, 0.38)' };
      styles[lastMove.to] = { backgroundColor: 'rgba(201, 154, 73, 0.38)' };
    }

    if (selectedSquare) {
      styles[selectedSquare] = {
        ...styles[selectedSquare],
        backgroundColor: 'rgba(201, 154, 73, 0.52)',
      };
    }

    for (const target of legalTargets) {
      styles[target.square] = {
        ...styles[target.square],
        background: target.isCapture
          ? 'radial-gradient(circle, transparent 58%, rgba(22, 21, 18, 0.28) 60%, rgba(22, 21, 18, 0.28) 72%, transparent 74%)'
          : 'radial-gradient(circle, rgba(22, 21, 18, 0.25) 24%, transparent 25%)',
      };
    }

    if (inCheckSquare) {
      styles[inCheckSquare] = {
        background:
          'radial-gradient(circle, rgba(184, 59, 59, 0.88) 0%, rgba(184, 59, 59, 0.55) 55%, rgba(184, 59, 59, 0.15) 85%)',
      };
    }

    if (premove) {
      styles[premove.from] = { backgroundColor: 'rgba(184, 59, 59, 0.45)' };
      styles[premove.to] = { backgroundColor: 'rgba(184, 59, 59, 0.55)' };
    }

    return styles;
  }, [lastMove, selectedSquare, legalTargets, inCheckSquare, premove]);

  // Anchor promotion picker directly over the promotion file (4 vertical squares)
  const promotionColIndex = pendingPromotion
    ? orientation === 'white'
      ? FILES.indexOf(pendingPromotion.to[0])
      : 7 - FILES.indexOf(pendingPromotion.to[0])
    : 0;
  const promoteAtTop = pendingPromotion
    ? (orientation === 'white' && pendingPromotion.to[1] === '8') ||
      (orientation === 'black' && pendingPromotion.to[1] === '1')
    : true;

  return (
    <div className="relative w-full max-w-[100vw] sm:max-w-[min(86vw,560px)] lg:max-w-[min(74dvh,600px)] aspect-square select-none rounded-[2px] overflow-hidden border border-[var(--border-hairline)]">
      <Chessboard
        id="local-chess-board"
        position={fen}
        boardOrientation={orientation}
        arePiecesDraggable={(isPlaying || allowPremove) && !isPaused}
        animationDuration={120}
        onPieceDrop={handlePieceDrop}
        onPieceDragBegin={handlePieceDragBegin}
        onPieceDragEnd={() => setSelectedSquare(null)}
        onSquareClick={handleSquareClick}
        customSquareStyles={customSquareStyles}
        customArrows={
          bestMoveArrow
            ? [[bestMoveArrow[0] as never, bestMoveArrow[1] as never, '#C99A49']]
            : []
        }
        customLightSquareStyle={{ backgroundColor: theme.lightSquare }}
        customDarkSquareStyle={{ backgroundColor: theme.darkSquare }}
      />

      {isPaused && (
        <div className="absolute inset-0 bg-[var(--bg-canvas)]/85 flex items-center justify-center z-10">
          <div className="px-5 py-2.5 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-sm font-medium tracking-wide">
            Game Paused
          </div>
        </div>
      )}

      {pendingPromotion && (
        <div
          role="dialog"
          aria-label="Choose promotion piece"
          className="absolute inset-0 bg-black/45 z-20"
          onClick={() => setPendingPromotion(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${promotionColIndex * 12.5}%`,
              width: '12.5%',
              top: promoteAtTop ? 0 : undefined,
              bottom: promoteAtTop ? undefined : 0,
            }}
            className="absolute flex flex-col bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[2px] overflow-hidden"
          >
            {PROMOTION_OPTIONS.map((opt) => (
              <button
                key={opt.piece}
                type="button"
                onClick={() => {
                  onMove(pendingPromotion.from, pendingPromotion.to, opt.piece);
                  setPendingPromotion(null);
                }}
                aria-label={opt.label}
                className="aspect-square flex items-center justify-center bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] last:border-b-0 transition-colors duration-150 cursor-pointer"
              >
                <span className="text-2xl sm:text-3xl leading-none text-[var(--text-primary)]">
                  {turn === 'w' ? opt.symbolW : opt.symbolB}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPendingPromotion(null)}
              className="py-1 text-[10px] uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-elevated)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
