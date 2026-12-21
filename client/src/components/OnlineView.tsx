import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Flag,
  Globe,
  Handshake,
  MessageSquareOff,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOnlineChessGame } from '../hooks/useOnlineChessGame';
import { BOARD_THEMES, getThemeById } from '../lib/themes';
import { TIME_CONTROL_PRESETS } from '../lib/timeControls';
import type { SidePreference, TimeControl } from '../types/chess';
import { ChessBoardPanel } from './ChessBoardPanel';
import { ClockBanner } from './ClockBanner';
import { GameOverModal } from './GameOverModal';
import { MoveHistory } from './MoveHistory';

interface OnlineViewProps {
  initialRoomId?: string | null;
  onBack: () => void;
  onRoomUrlChange?: (roomId: string | null) => void;
}

export function OnlineView({
  initialRoomId = null,
  onBack,
  onRoomUrlChange,
}: OnlineViewProps) {
  const { user } = useAuth();
  const [selectedTc, setSelectedTc] = useState<TimeControl | null>(
    TIME_CONTROL_PRESETS[4].timeControl, // 5+0 default
  );
  const [sidePref, setSidePref] = useState<SidePreference>('random');
  const [joinCode, setJoinCode] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMuted, setChatMuted] = useState(false);

  const {
    roomId,
    connected,
    isWakingServer,
    errorMsg,
    players,
    myColor,
    gameState,
    pendingDrawFrom,
    rematchVotes,
    opponentDisconnectSec,
    chatMessages,
    themeId,
    muted,
    moves,
    material,
    inCheckSquare,
    canAbort,
    premove,
    setPremove,
    pingMs,
    createRoom,
    joinRoom,
    makeMove,
    offerDraw,
    respondDraw,
    resign,
    abortGame,
    requestRematch,
    sendChat,
    flipBoard,
    setThemeId,
    toggleMute,
    getLegalTargets,
    isPromotionMove,
  } = useOnlineChessGame({
    sessionId: user.sessionId,
    userId: user.id,
    playerName: user.name,
    initialRoomId,
  });

  const theme = getThemeById(themeId);
  const isPlaying = gameState.status === 'playing';
  const isTimed = gameState.timeControl !== null;

  const handleCreate = async () => {
    const code = await createRoom(selectedTc, sidePref);
    onRoomUrlChange?.(code);
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    const code = joinCode.trim().toUpperCase();
    joinRoom(code);
    onRoomUrlChange?.(code);
  };

  const handleCopyInvite = async () => {
    if (!roomId) return;
    const url = `${window.location.origin}/play/${roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1500);
    } catch {
      // ignore
    }
  };

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendChat(chatInput);
    setChatInput('');
  };

  if (!roomId) {
    return (
      <div className="w-full max-w-2xl mx-auto p-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Hub</span>
        </button>

        {isWakingServer && (
          <div className="mb-4 px-4 py-2.5 rounded-[4px] bg-amber-500/15 border border-amber-500/40 text-xs text-amber-200">
            Waking up game server... please wait a moment.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <Globe className="w-5 h-5 text-sky-400" />
              <h2 className="text-base font-bold text-[var(--text-primary)]">Create Room</h2>
            </div>

            <div>
              <p className="text-xs text-[var(--text-secondary)] mb-1.5">Time Control</p>
              <div className="grid grid-cols-4 gap-1.5">
                {TIME_CONTROL_PRESETS.map((p) => {
                  const active =
                    (p.timeControl === null && selectedTc === null) ||
                    (p.timeControl !== null &&
                      selectedTc !== null &&
                      p.timeControl.initialMs === selectedTc.initialMs &&
                      p.timeControl.incrementMs === selectedTc.incrementMs);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedTc(p.timeControl)}
                      className={`py-1.5 rounded text-xs border cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 border-sky-500 text-sky-200'
                          : 'bg-neutral-950 border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs text-[var(--text-secondary)] mb-1.5">Side Preference</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['white', 'random', 'black'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSidePref(s)}
                    className={`py-1.5 rounded text-xs capitalize border cursor-pointer ${
                      sidePref === s
                        ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                        : 'bg-neutral-950 border-[var(--border-hairline)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={!connected}
              onClick={() => void handleCreate()}
              className="w-full py-2.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
            >
              {connected ? 'Create Private Room' : 'Connecting...'}
            </button>
          </div>

          <form
            onSubmit={handleJoin}
            className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">Join by Code</h2>
              <p className="text-xs text-[var(--text-secondary)] mb-4">
                Enter a 6-character room code shared by your friend.
              </p>
              <input
                type="text"
                maxLength={6}
                placeholder="e.g. K7X9P2"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="w-full px-3 py-2.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono text-sm uppercase tracking-widest text-[var(--text-primary)]"
              />
            </div>

            <button
              type="submit"
              disabled={!connected || joinCode.trim().length < 4}
              className="w-full py-2.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
            >
              Join Room
            </button>
          </form>
        </div>
      </div>
    );
  }

  const topColor = gameState.orientation === 'white' ? 'b' : 'w';
  const bottomColor = gameState.orientation === 'white' ? 'w' : 'b';
  const labelFor = (c: 'w' | 'b') => {
    const p = players[c];
    if (!p) return c === 'w' ? 'Waiting for White...' : 'Waiting for Black...';
    return `${p.name}${myColor === c ? ' (You)' : ''}`;
  };

  return (
    <div className="w-full max-w-5xl mx-auto p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={() => {
            onRoomUrlChange?.(null);
            onBack();
          }}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Hub</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
            Room: {roomId}
          </span>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600/20 border border-sky-500/40 text-xs text-sky-200 hover:bg-sky-600/30 cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Copied Link' : 'Copy Invite Link'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-3 px-4 py-2 rounded-[4px] bg-red-950/70 border border-red-700/60 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {opponentDisconnectSec !== null && isPlaying && (
        <div className="mb-3 px-4 py-2 rounded-[4px] bg-amber-950/70 border border-amber-700/60 text-xs text-amber-200">
          Opponent disconnected — waiting {opponentDisconnectSec}s...
        </div>
      )}

      {pendingDrawFrom && pendingDrawFrom !== myColor && isPlaying && (
        <div className="mb-3 px-4 py-2 rounded-[4px] bg-sky-950/70 border border-sky-700/60 flex items-center justify-between text-xs text-sky-100">
          <span>Opponent offered a draw.</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => respondDraw(true)}
              className="px-2.5 py-1 rounded bg-emerald-600 text-white cursor-pointer"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => respondDraw(false)}
              className="px-2.5 py-1 rounded bg-neutral-700 text-[var(--text-primary)] cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 lg:gap-6 items-start">
        <section className="flex flex-col items-center gap-2.5 w-full">
          <div className="w-full max-w-[min(86vw,560px)] lg:max-w-[min(74vh,600px)]">
            <ClockBanner
              color={topColor}
              label={labelFor(topColor)}
              isActiveTurn={isPlaying && gameState.turn === topColor}
              clockMs={gameState.clocks[topColor]}
              isTimed={isTimed}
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
            isPlaying={isPlaying && gameState.turn === myColor}
            isPaused={false}
            theme={theme}
            getLegalTargets={getLegalTargets}
            isPromotionMove={isPromotionMove}
            onMove={makeMove}
            allowPremove={isPlaying && gameState.turn !== myColor}
            premove={premove}
            onSetPremove={setPremove}
          />

          <div className="w-full max-w-[min(86vw,560px)] lg:max-w-[min(74vh,600px)]">
            <ClockBanner
              color={bottomColor}
              label={labelFor(bottomColor)}
              isActiveTurn={isPlaying && gameState.turn === bottomColor}
              clockMs={gameState.clocks[bottomColor]}
              isTimed={isTimed}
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
            <span className="text-sm font-bold text-[var(--text-primary)]">
              {gameState.status === 'waiting' ? 'Waiting for opponent...' : 'Online Match'}
            </span>
            <div className="flex items-center gap-2">
              {pingMs > 0 && (
                <span className="text-[10px] font-mono text-[var(--text-secondary)]">{pingMs}ms</span>
              )}
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-emerald-400' : 'bg-red-400'
                }`}
                title={connected ? 'Connected' : 'Disconnected'}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {canAbort ? (
              <button
                type="button"
                onClick={abortGame}
                className="inline-flex items-center justify-center gap-1.5 py-2 rounded-[4px] text-xs bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Abort</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={offerDraw}
                disabled={!isPlaying}
                className="inline-flex items-center justify-center gap-1.5 py-2 rounded-[4px] text-xs bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Handshake className="w-3.5 h-3.5" />
                <span>Offer Draw</span>
              </button>
            )}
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

          {/* Room Chat */}
          <div className="rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Room Chat</span>
              <button
                type="button"
                onClick={() => setChatMuted((m) => !m)}
                className="inline-flex items-center gap-1 text-[11px] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <MessageSquareOff className="w-3 h-3" />
                <span>{chatMuted ? 'Unmute Chat' : 'Mute Chat'}</span>
              </button>
            </div>
            {!chatMuted && (
              <>
                <div className="max-h-28 overflow-y-auto flex flex-col gap-1 text-xs">
                  {chatMessages.length === 0 ? (
                    <span className="text-[var(--text-muted)]">No messages yet.</span>
                  ) : (
                    chatMessages.map((m, i) => (
                      <div key={`${m.timestamp}-${i}`} className="text-[var(--text-primary)]">
                        <span className="font-semibold text-[var(--text-secondary)]">{m.sender}: </span>
                        <span>{m.message}</span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleSendChat} className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={200}
                    placeholder="Say hi..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    aria-label="Send chat"
                    className="px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] text-[var(--text-primary)] cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            )}
          </div>
        </aside>
      </div>

      <GameOverModal
        status={gameState.status}
        winner={gameState.winner}
        actionLabel={
          myColor && rematchVotes.includes(myColor)
            ? `Rematch Requested (${rematchVotes.length}/2)`
            : `Rematch (${rematchVotes.length}/2)`
        }
        onNewGame={requestRematch}
        secondaryLabel="Back to Hub"
        onSecondaryAction={() => {
          onRoomUrlChange?.(null);
          onBack();
        }}
      />
    </div>
  );
}
