import { useState } from 'react';
import {
  Check,
  Copy,
  Flag,
  Handshake,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BOARD_THEMES } from '../lib/themes';
import { TIME_CONTROL_PRESETS } from '../lib/timeControls';
import type { GameStatus, TimeControl } from '../types/chess';

interface ControlsPanelProps {
  status: GameStatus;
  hasStarted: boolean;
  isPaused: boolean;
  autoFlip: boolean;
  muted: boolean;
  themeId: string;
  timeControl: TimeControl | null;
  fen: string;
  pgn: string;
  onUndo: () => void;
  onReset: (tc?: TimeControl | null) => void;
  onResign: () => void;
  onDraw: () => void;
  onFlip: () => void;
  onToggleAutoFlip: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onSelectTheme: (id: string) => void;
}

export function ControlsPanel({
  status,
  hasStarted,
  isPaused,
  autoFlip,
  muted,
  themeId,
  timeControl,
  fen,
  pgn,
  onUndo,
  onReset,
  onResign,
  onDraw,
  onFlip,
  onToggleAutoFlip,
  onTogglePause,
  onToggleMute,
  onSelectTheme,
}: ControlsPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'fen' | 'pgn' | null>(null);

  const isPlaying = status === 'playing';
  const activePresetId =
    TIME_CONTROL_PRESETS.find((p) => {
      if (!p.timeControl && !timeControl) return true;
      if (!p.timeControl || !timeControl) return false;
      return (
        p.timeControl.initialMs === timeControl.initialMs &&
        p.timeControl.incrementMs === timeControl.incrementMs
      );
    })?.id ?? 'untimed';

  const handleCopy = async (key: 'fen' | 'pgn', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleNewGameClick = () => {
    if (isPlaying && hasStarted && !confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    onReset();
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Time Control Presets */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
          <span className="font-semibold">Time Control</span>
          {timeControl && isPlaying && (
            <button
              type="button"
              onClick={onTogglePause}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)] cursor-pointer"
            >
              {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              <span>{isPaused ? 'Resume' : 'Pause'}</span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1">
          {TIME_CONTROL_PRESETS.map((preset) => {
            const active = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onReset(preset.timeControl);
                }}
                className={`px-2 py-1.5 rounded-[4px] font-mono-tabular text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#2F6B4F] border-[#2F6B4F] text-[#ECE9E2]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Action Controls */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!isPlaying || !hasStarted}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[4px] text-xs font-medium bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] disabled:opacity-40 disabled:pointer-events-none text-[var(--text-primary)] cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Undo</span>
        </button>

        <button
          type="button"
          onClick={handleNewGameClick}
          className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[4px] text-xs font-medium border cursor-pointer ${
            confirmReset
              ? 'bg-[#C99A49] border-[#C99A49] text-[#161512]'
              : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:opacity-90'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{confirmReset ? 'Confirm Reset?' : 'New Game'}</span>
        </button>

        <button
          type="button"
          onClick={onDraw}
          disabled={!isPlaying}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[4px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-hairline)] disabled:opacity-40 disabled:pointer-events-none text-[var(--text-primary)] cursor-pointer"
        >
          <Handshake className="w-3.5 h-3.5" />
          <span>Offer Draw</span>
        </button>

        <button
          type="button"
          onClick={onResign}
          disabled={!isPlaying}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[4px] text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-hairline)] hover:border-[#B83B3B] hover:text-[#B83B3B] disabled:opacity-40 disabled:pointer-events-none text-[var(--text-primary)] cursor-pointer"
        >
          <Flag className="w-3.5 h-3.5" />
          <span>Resign</span>
        </button>
      </div>

      {/* Board Orientation, Auto-Flip, Theme & Audio */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onFlip}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-xs bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Flip</span>
        </button>

        <button
          type="button"
          onClick={onToggleAutoFlip}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-xs border cursor-pointer ${
            autoFlip
              ? 'bg-[#2F6B4F] border-[#2F6B4F] text-[#ECE9E2]'
              : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
          }`}
        >
          <span>Auto-Flip: {autoFlip ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-xs bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span>{muted ? 'Muted' : 'Sound'}</span>
        </button>

        <select
          id="board-theme-select"
          name="boardTheme"
          aria-label="Board theme"
          value={themeId}
          onChange={(e) => onSelectTheme(e.target.value)}
          className="ml-auto px-2.5 py-1.5 rounded-[4px] text-xs bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
        >
          {BOARD_THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {/* Export PGN / Copy FEN */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => void handleCopy('pgn', pgn || '(no moves)')}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-xs bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          {copiedKey === 'pgn' ? <Check className="w-3.5 h-3.5 text-[#2F6B4F]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedKey === 'pgn' ? 'Copied PGN' : 'Export PGN'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopy('fen', fen)}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-xs bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          {copiedKey === 'fen' ? <Check className="w-3.5 h-3.5 text-[#2F6B4F]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedKey === 'fen' ? 'Copied FEN' : 'Copy FEN'}</span>
        </button>
      </div>
    </div>
  );
}
