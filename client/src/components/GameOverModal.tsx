import type { GameStatus, PieceColor } from '../types/chess';

interface GameOverModalProps {
  status: GameStatus;
  winner: PieceColor | 'draw' | null;
  onNewGame: () => void;
  actionLabel?: string;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  tertiaryLabel?: string;
  onTertiaryAction?: () => void;
}

function getGameOverText(
  status: GameStatus,
  winner: PieceColor | 'draw' | null,
): { title: string; subtitle: string } {
  const winnerLabel =
    winner === 'w' ? 'White wins' : winner === 'b' ? 'Black wins' : 'Draw';

  switch (status) {
    case 'checkmate':
      return { title: 'Checkmate', subtitle: winnerLabel };
    case 'stalemate':
      return { title: 'Stalemate', subtitle: 'Draw' };
    case 'draw_repetition':
      return { title: 'Draw', subtitle: 'Threefold Repetition' };
    case 'draw_insufficient':
      return { title: 'Draw', subtitle: 'Insufficient Material' };
    case 'draw_50_move':
      return { title: 'Draw', subtitle: '50-Move Rule' };
    case 'draw_agreement':
      return { title: 'Draw', subtitle: 'Mutual Agreement' };
    case 'resigned':
      return { title: winnerLabel, subtitle: 'by Resignation' };
    case 'abandoned':
      return { title: winnerLabel, subtitle: 'by Abandonment' };
    case 'aborted':
      return { title: 'Game Aborted', subtitle: 'Ended before move 2' };
    case 'timeout':
      return {
        title: winner === 'draw' ? 'Draw' : winnerLabel,
        subtitle: winner === 'draw' ? 'Timeout vs Insufficient Material' : 'on Time',
      };
    default:
      return { title: 'Game Over', subtitle: '' };
  }
}

export function GameOverModal({
  status,
  winner,
  onNewGame,
  actionLabel = 'Play Again',
  secondaryLabel,
  onSecondaryAction,
  tertiaryLabel,
  onTertiaryAction,
}: GameOverModalProps) {
  if (status === 'playing' || status === 'waiting') return null;
  const { title, subtitle } = getGameOverText(status, winner);

  return (
    <div
      role="dialog"
      aria-label="Game over"
      className="fixed inset-0 bg-black/55 flex items-center justify-center z-30 p-4"
    >
      <div className="w-full max-w-xs rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 text-center">
        <h2 className="font-display text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
          {title}
        </h2>
        <p className="text-xs uppercase tracking-widest text-[var(--text-secondary)] mt-1.5 mb-6">
          {subtitle}
        </p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onNewGame}
            className="w-full py-2.5 px-4 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-[#ECE9E2] font-semibold text-sm transition-colors duration-150 cursor-pointer"
          >
            {actionLabel}
          </button>
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="w-full py-2 px-4 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] font-medium text-xs transition-colors duration-150 cursor-pointer"
            >
              {secondaryLabel}
            </button>
          )}
          {tertiaryLabel && onTertiaryAction && (
            <button
              type="button"
              onClick={onTertiaryAction}
              className="w-full py-1.5 px-4 rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium text-xs transition-colors duration-150 cursor-pointer"
            >
              {tertiaryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
