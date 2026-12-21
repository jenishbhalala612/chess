import { formatClock } from '../lib/timeControls';
import type { PieceColor, PieceType } from '../types/chess';

interface ClockBannerProps {
  color: PieceColor;
  label: string;
  isActiveTurn: boolean;
  clockMs: number;
  isTimed: boolean;
  capturedPieces: PieceType[];
  materialAdvantage: number;
}

const CAPTURED_SYMBOLS: Record<PieceColor, Record<PieceType, string>> = {
  w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' },
  b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' },
};

export function ClockBanner({
  color,
  label,
  isActiveTurn,
  clockMs,
  isTimed,
  capturedPieces,
  materialAdvantage,
}: ClockBannerProps) {
  const capturedColor: PieceColor = color === 'w' ? 'b' : 'w';
  const isLowTime = isTimed && clockMs > 0 && clockMs < 20_000;

  return (
    <div
      className="flex items-center justify-between gap-3 px-3 py-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-colors duration-150"
      style={{
        borderLeftWidth: isActiveTurn ? '3px' : '1px',
        borderLeftColor: isActiveTurn ? 'var(--accent-primary)' : 'var(--border-hairline)',
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={`w-2.5 h-2.5 rounded-[2px] shrink-0 border ${
            color === 'w'
              ? 'bg-[#ECE9E2] border-[#9E998E]'
              : 'bg-[#1F1D19] border-[#66625A]'
          }`}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-[var(--text-primary)] truncate">
              {label}
            </span>
          </div>
          <div className="flex items-center gap-1.5 min-h-[16px] text-xs text-[var(--text-secondary)]">
            {capturedPieces.length > 0 && (
              <span className="tracking-tight leading-none">
                {capturedPieces.map((p, idx) => (
                  <span key={`${p}-${idx}`}>{CAPTURED_SYMBOLS[capturedColor][p]}</span>
                ))}
              </span>
            )}
            {materialAdvantage > 0 && (
              <span className="font-mono-tabular text-[11px] font-semibold text-[var(--accent-brass)]">
                +{materialAdvantage}
              </span>
            )}
          </div>
        </div>
      </div>

      {isTimed && (
        <div
          className="px-3 py-1 rounded-[4px] font-mono-tabular text-[22px] leading-tight font-bold shrink-0 border"
          style={
            isActiveTurn
              ? isLowTime
                ? {
                    backgroundColor: 'rgba(184, 59, 59, 0.16)',
                    color: 'var(--accent-danger)',
                    borderColor: 'var(--accent-danger)',
                  }
                : {
                    backgroundColor: 'var(--clock-active-bg)',
                    color: 'var(--clock-active-text)',
                    borderColor: 'var(--clock-active-bg)',
                  }
              : {
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                  borderColor: 'var(--border-hairline)',
                }
          }
        >
          {formatClock(clockMs)}
        </div>
      )}
    </div>
  );
}
