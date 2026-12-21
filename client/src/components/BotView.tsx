import { useState } from 'react';
import { ArrowLeft, Bot, Flag, RefreshCw, Undo2, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBotChessGame } from '../hooks/useBotChessGame';
import { BOARD_THEMES, getThemeById } from '../lib/themes';
import { BOT_LEVELS, type BotLevelConfig, type SidePreference } from '../types/chess';
import { ChessBoardPanel } from './ChessBoardPanel';
import { ClockBanner } from './ClockBanner';
import { GameOverModal } from './GameOverModal';
import { MoveHistory } from './MoveHistory';

interface BotViewProps {
  onBack: () => void;
}

export function BotView({ onBack }: BotViewProps) {
  const { user } = useAuth();
  const [selectedLevel, setSelectedLevel] = useState<BotLevelConfig>(BOT_LEVELS[1]);
  const [selectedSide, setSelectedSide] = useState<SidePreference>('white');
  const [started, setStarted] = useState(false);

  const {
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
  } = useBotChessGame({ playerId: user.id, playerName: user.name });

  const theme = getThemeById(themeId);
  const isPlaying = gameState.status === 'playing';

  if (!started) {
    return (
      <div className="w-full max-w-md mx-auto p-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Hub</span>
        </button>

        <div className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[4px] bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Play vs. Stockfish</h2>
              <p className="text-xs text-[var(--text-secondary)]">Runs 100% locally in your browser</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">Difficulty</p>
            <div className="grid grid-cols-1 gap-1.5">
              {BOT_LEVELS.map((lvl) => (
                <button
                  key={lvl.level}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`flex items-center justify-between px-3 py-2 rounded-[4px] text-xs border cursor-pointer ${
                    selectedLevel.level === lvl.level
                      ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                      : 'bg-neutral-950 border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-neutral-800'
                  }`}
                >
                  <span className="font-semibold">
                    Level {lvl.level}: {lvl.label}
                  </span>
                  <span className="text-[11px] opacity-75">Depth {lvl.depth}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">Play As</p>
            <div className="grid grid-cols-3 gap-2">
              {(['white', 'random', 'black'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setSelectedSide(side)}
                  className={`py-2 rounded-[4px] text-xs font-medium capitalize border cursor-pointer ${
                    selectedSide === side
                      ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                      : 'bg-neutral-950 border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {side}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              startNewBotGame(selectedLevel, selectedSide);
              setStarted(true);
            }}
            className="w-full py-2.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-white font-semibold text-sm cursor-pointer"
          >
            Start Match
          </button>
        </div>
      </div>
    );
  }

  const topColor = gameState.orientation === 'white' ? 'b' : 'w';
  const bottomColor = gameState.orientation === 'white' ? 'w' : 'b';
  const labelFor = (c: 'w' | 'b') =>
    c === playerColor ? `${user.name} (You)` : `Stockfish Lvl ${botLevel.level}`;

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

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 lg:gap-6 items-start">
        <section className="flex flex-col items-center gap-2.5 w-full">
          <div className="w-full max-w-[min(86vw,560px)] lg:max-w-[min(74vh,600px)]">
            <ClockBanner
              color={topColor}
              label={labelFor(topColor)}
              isActiveTurn={isPlaying && gameState.turn === topColor}
              clockMs={0}
              isTimed={false}
              capturedPieces={
                topColor === 'w' ? material.capturedByWhite : material.capturedByBlack
              }
              materialAdvantage={
                topColor === 'w' ? material.whiteAdvantage : material.blackAdvantage
              }
            />
          </div>

          <ChessBoardPanel
            fen={gameState.fen}
            turn={gameState.turn}
            orientation={gameState.orientation}
            lastMove={gameState.lastMove}
            inCheckSquare={inCheckSquare}
            isPlaying={isPlaying && gameState.turn === playerColor}
            isPaused={false}
            theme={theme}
            getLegalTargets={getLegalTargets}
            isPromotionMove={isPromotionMove}
            onMove={makeMove}
          />

          <div className="w-full max-w-[min(86vw,560px)] lg:max-w-[min(74vh,600px)]">
            <ClockBanner
              color={bottomColor}
              label={labelFor(bottomColor)}
              isActiveTurn={isPlaying && gameState.turn === bottomColor}
              clockMs={0}
              isTimed={false}
              capturedPieces={
                bottomColor === 'w' ? material.capturedByWhite : material.capturedByBlack
              }
              materialAdvantage={
                bottomColor === 'w' ? material.whiteAdvantage : material.blackAdvantage
              }
            />
          </div>
        </section>

        <aside className="w-full flex flex-col gap-3 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              vs. Stockfish ({botLevel.label})
            </h2>
            {isBotThinking && (
              <span className="text-xs text-amber-400 animate-pulse">Thinking...</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={undoMove}
              disabled={!isPlaying || isBotThinking}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-[4px] text-xs bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={resign}
              disabled={!isPlaying}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-[4px] text-xs bg-neutral-800 hover:bg-red-900/70 disabled:opacity-40 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Resign</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={flipBoard}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-xs bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-xs bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{muted ? 'Muted' : 'Sound'}</span>
            </button>
            <select
              aria-label="Board theme"
              value={themeId}
              onChange={(e) => setThemeId(e.target.value)}
              className="ml-auto px-2.5 py-1.5 rounded-[4px] text-xs bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
            >
              {BOARD_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <MoveHistory moves={moves} />
        </aside>
      </div>

      <GameOverModal
        status={gameState.status}
        winner={gameState.winner}
        onNewGame={() => startNewBotGame(botLevel, selectedSide)}
        secondaryLabel="Change Difficulty"
        onSecondaryAction={() => setStarted(false)}
        tertiaryLabel="Back to Hub"
        onTertiaryAction={onBack}
      />
    </div>
  );
}
