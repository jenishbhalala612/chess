import { useEffect, useState } from 'react';
import { ArrowLeft, LogIn, LogOut, Moon, Sun, User } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BotView } from './components/BotView';
import { ChessBoardPanel } from './components/ChessBoardPanel';
import { ClockBanner } from './components/ClockBanner';
import { ControlsPanel } from './components/ControlsPanel';
import { FogOfWarView } from './components/FogOfWarView';
import { FourPlayerView } from './components/FourPlayerView';
import { GameOverModal } from './components/GameOverModal';
import { GameReview } from './components/GameReview';
import { LeaderboardPage } from './components/LeaderboardPage';
import { ModeHub } from './components/ModeHub';
import { MoveHistory } from './components/MoveHistory';
import { OnlineView } from './components/OnlineView';
import { ProfilePage } from './components/ProfilePage';
import { PuzzlesView } from './components/PuzzlesView';
import { RankedLobby } from './components/RankedLobby';
import { ReplayViewer } from './components/ReplayViewer';
import { SpectateView } from './components/SpectateView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useColorMode } from './context/ThemeContext';
import { useChessGame } from './hooks/useChessGame';
import { getThemeById } from './lib/themes';
import type { GameMode, SavedGameRecord } from './types/chess';

function parseRouteFromPath(): { mode: GameMode; roomId: string | null } {
  const playMatch = window.location.pathname.match(/^\/play\/([A-Za-z0-9]{4,8})\/?$/);
  if (playMatch) return { mode: 'online', roomId: playMatch[1].toUpperCase() };
  const watchMatch = window.location.pathname.match(/^\/watch\/([A-Za-z0-9]{4,8})\/?$/);
  if (watchMatch) return { mode: 'spectate', roomId: watchMatch[1].toUpperCase() };
  return { mode: 'hub', roomId: null };
}

function LocalChessView({ onBack }: { onBack: () => void }) {
  const {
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
  } = useChessGame();

  const theme = getThemeById(themeId);
  const isPlaying = gameState.status === 'playing';
  const isTimed = gameState.timeControl !== null;
  const topColor = gameState.orientation === 'white' ? 'b' : 'w';
  const bottomColor = gameState.orientation === 'white' ? 'w' : 'b';

  const renderBanner = (color: 'w' | 'b') => (
    <ClockBanner
      color={color}
      label={color === 'w' ? 'Player 1 (White)' : 'Player 2 (Black)'}
      isActiveTurn={isPlaying && gameState.turn === color}
      clockMs={gameState.clocks[color]}
      isTimed={isTimed}
      capturedPieces={
        color === 'w' ? material.capturedByWhite : material.capturedByBlack
      }
      materialAdvantage={
        color === 'w' ? material.whiteAdvantage : material.blackAdvantage
      }
    />
  );

  return (
    <div className="w-full max-w-5xl mx-auto p-2 sm:p-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-2.5 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Lobby</span>
      </button>

      <main className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 lg:gap-6 items-start">
        <section className="flex flex-col items-center gap-2 w-full">
          <div className="w-full max-w-[100vw] sm:max-w-[min(86vw,560px)] lg:max-w-[min(74dvh,600px)]">
            {renderBanner(topColor)}
          </div>

          <ChessBoardPanel
            fen={gameState.fen}
            turn={gameState.turn}
            orientation={gameState.orientation}
            lastMove={gameState.lastMove}
            inCheckSquare={inCheckSquare}
            isPlaying={isPlaying}
            isPaused={isPaused}
            theme={theme}
            getLegalTargets={getLegalTargets}
            isPromotionMove={isPromotionMove}
            onMove={makeMove}
          />

          <div className="w-full max-w-[100vw] sm:max-w-[min(86vw,560px)] lg:max-w-[min(74dvh,600px)]">
            {renderBanner(bottomColor)}
          </div>
        </section>

        <aside className="w-full flex flex-col gap-3 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5 sm:p-4">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
            <h1 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Chess — Local 1v1
            </h1>
            <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
              Pass &amp; Play
            </span>
          </div>

          <ControlsPanel
            status={gameState.status}
            hasStarted={hasStarted}
            isPaused={isPaused}
            autoFlip={gameState.autoFlip}
            muted={muted}
            themeId={themeId}
            timeControl={gameState.timeControl}
            fen={gameState.fen}
            pgn={gameState.pgn}
            onUndo={undoMove}
            onReset={resetGame}
            onResign={resign}
            onDraw={acceptDraw}
            onFlip={flipBoard}
            onToggleAutoFlip={toggleAutoFlip}
            onTogglePause={togglePause}
            onToggleMute={toggleMute}
            onSelectTheme={setThemeId}
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Move History
            </span>
            <MoveHistory moves={moves} />
          </div>
        </aside>
      </main>

      <GameOverModal
        status={gameState.status}
        winner={gameState.winner}
        onNewGame={() => resetGame()}
      />
    </div>
  );
}

function AppShell() {
  const { user, signOut } = useAuth();
  const { colorMode, toggleColorMode } = useColorMode();
  const initialRoute = parseRouteFromPath();
  const [mode, setMode] = useState<GameMode>(initialRoute.mode);
  const [onlineRoomId, setOnlineRoomId] = useState<string | null>(
    initialRoute.mode === 'online' ? initialRoute.roomId : null,
  );
  const [watchRoomId, setWatchRoomId] = useState<string | null>(
    initialRoute.mode === 'spectate' ? initialRoute.roomId : null,
  );
  const [replayGame, setReplayGame] = useState<SavedGameRecord | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      const next = parseRouteFromPath();
      if (next.mode === 'online') {
        setOnlineRoomId(next.roomId);
        setMode('online');
      } else if (next.mode === 'spectate') {
        setWatchRoomId(next.roomId);
        setMode('spectate');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const syncPath = (prefix: '/play/' | '/watch/' | null, roomId: string | null) => {
    const targetPath = prefix && roomId ? `${prefix}${roomId}` : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const navigate = (next: GameMode) => {
    syncPath(null, null);
    setOnlineRoomId(null);
    setWatchRoomId(null);
    setMode(next);
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Slim 56px Editorial Top Bar */}
      <header className="h-14 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 shrink-0">
        <div className="max-w-5xl h-full mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate('hub')}
              className="inline-flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] hover:text-[#C99A49] transition-colors cursor-pointer"
            >
              <span aria-hidden="true">♞</span>
              <span>Chess Club</span>
            </button>

            <nav className="hidden md:flex items-center gap-4 text-xs font-medium">
              {([
                ['hub', 'Play'],
                ['puzzles', 'Puzzles'],
                ['spectate', 'Live'],
                ['leaderboard', 'Standings'],
              ] as Array<[GameMode, string]>).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => navigate(m)}
                  className={`py-1 border-b-2 transition-colors cursor-pointer ${
                    mode === m
                      ? 'border-[#2F6B4F] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleColorMode}
              aria-label={colorMode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={colorMode === 'dark' ? 'Editorial Light' : 'Clubhouse Dark'}
              className="p-1.5 rounded-[4px] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              {colorMode === 'dark' ? (
                <Sun className="w-4 h-4 text-[#C99A49]" />
              ) : (
                <Moon className="w-4 h-4 text-[var(--text-primary)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMode('profile')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>{user.name}</span>
            </button>

            {user.isGuest ? (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-xs font-semibold text-[#ECE9E2] cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col justify-center">
        {mode === 'hub' && <ModeHub onSelectMode={navigate} />}

        {mode === 'local' && <LocalChessView onBack={() => setMode('hub')} />}

        {mode === 'bot' && <BotView onBack={() => setMode('hub')} />}

        {mode === 'online' && (
          <OnlineView
            initialRoomId={onlineRoomId}
            onBack={() => navigate('hub')}
            onRoomUrlChange={(id) => {
              setOnlineRoomId(id);
              syncPath(id ? '/play/' : null, id);
            }}
          />
        )}

        {mode === 'ranked' && (
          <RankedLobby
            onBack={() => setMode('hub')}
            onMatchFound={(roomId) => {
              setOnlineRoomId(roomId);
              syncPath('/play/', roomId);
              setMode('online');
            }}
          />
        )}

        {mode === 'puzzles' && <PuzzlesView onBack={() => setMode('hub')} />}

        {mode === 'spectate' && (
          <SpectateView
            initialRoomId={watchRoomId}
            onBack={() => navigate('hub')}
            onWatchUrlChange={(id) => {
              setWatchRoomId(id);
              syncPath(id ? '/watch/' : null, id);
            }}
          />
        )}

        {mode === 'leaderboard' && <LeaderboardPage onBack={() => setMode('hub')} />}

        {mode === 'fog' && <FogOfWarView onBack={() => setMode('hub')} />}

        {mode === 'fourplayer' && <FourPlayerView onBack={() => setMode('hub')} />}

        {mode === 'profile' && (
          <ProfilePage
            onBack={() => setMode('hub')}
            onReplay={(game) => {
              setReplayGame(game);
              setMode('replay');
            }}
          />
        )}

        {mode === 'replay' && replayGame && (
          <ReplayViewer
            game={replayGame}
            onBack={() => setMode('profile')}
            onReview={() => setMode('review')}
          />
        )}

        {mode === 'review' && replayGame && (
          <GameReview
            game={replayGame}
            onBack={() => setMode('replay')}
          />
        )}
      </div>

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
