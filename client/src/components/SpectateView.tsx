import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, RefreshCw } from 'lucide-react';
import { Chess } from 'chess.js';
import { io } from 'socket.io-client';
import { fetchLiveGamesApi, SERVER_URL } from '../lib/api';
import { getThemeById } from '../lib/themes';
import { loadSettings } from '../lib/storage';
import type { LiveGameSummary, MoveRow, PieceColor } from '../types/chess';
import { ChessBoardPanel } from './ChessBoardPanel';
import { ClockBanner } from './ClockBanner';
import { MoveHistory } from './MoveHistory';

interface SpectateViewProps {
  initialRoomId?: string | null;
  onBack: () => void;
  onWatchUrlChange?: (roomId: string | null) => void;
}

export function SpectateView({
  initialRoomId = null,
  onBack,
  onWatchUrlChange,
}: SpectateViewProps) {
  const [liveGames, setLiveGames] = useState<LiveGameSummary[]>([]);
  const [watchingId, setWatchingId] = useState<string | null>(initialRoomId);
  const [fen, setFen] = useState(new Chess().fen());
  const [turn, setTurn] = useState<PieceColor>('w');
  const [clocks, setClocks] = useState({ w: 0, b: 0 });
  const [isTimed, setIsTimed] = useState(false);
  const [players, setPlayers] = useState<{ w: string; b: string }>({ w: 'White', b: 'Black' });
  const [moves, setMoves] = useState<MoveRow[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [statusText, setStatusText] = useState('Live');

  const theme = getThemeById(loadSettings().themeId);

  const loadDirectory = async () => {
    const games = await fetchLiveGamesApi();
    setLiveGames(games);
  };

  useEffect(() => {
    if (!watchingId) void loadDirectory();
  }, [watchingId]);

  useEffect(() => {
    if (!watchingId) return;
    const socket = io(SERVER_URL, { transports: ['websocket', 'polling'] });

    const syncHistory = (pgn: string) => {
      const c = new Chess();
      if (pgn) {
        try {
          c.loadPgn(pgn);
        } catch {
          // ignore
        }
      }
      const hist = c.history();
      const rows: MoveRow[] = [];
      for (let i = 0; i < hist.length; i += 2) {
        rows.push({ moveNumber: i / 2 + 1, white: hist[i], black: hist[i + 1] });
      }
      setMoves(rows);
    };

    socket.on('connect', () => {
      socket.emit('spectate_room', { roomId: watchingId });
    });

    socket.on('room_state', (s: {
      fen: string;
      pgn: string;
      turn: PieceColor;
      clocks: { w: number; b: number };
      timeControl: unknown;
      lastMove: { from: string; to: string } | null;
      status: string;
      players: { w: { name: string } | null; b: { name: string } | null };
    }) => {
      setFen(s.fen);
      setTurn(s.turn);
      setClocks(s.clocks);
      setIsTimed(s.timeControl !== null);
      setLastMove(s.lastMove);
      setPlayers({
        w: s.players.w?.name ?? 'White',
        b: s.players.b?.name ?? 'Black',
      });
      setStatusText(s.status === 'playing' ? 'Live' : s.status);
      syncHistory(s.pgn);
    });

    socket.on('move_applied', (p: {
      fen: string;
      pgn: string;
      turn: PieceColor;
      clocks: { w: number; b: number };
      lastMove: { from: string; to: string };
    }) => {
      setFen(p.fen);
      setTurn(p.turn);
      setClocks(p.clocks);
      setLastMove(p.lastMove);
      syncHistory(p.pgn);
    });

    socket.on('game_over', (p: { termination: string }) => {
      setStatusText(`Finished (${p.termination})`);
    });

    return () => {
      socket.disconnect();
    };
  }, [watchingId]);

  if (!watchingId) {
    return (
      <div className="w-full max-w-3xl mx-auto p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Hub</span>
          </button>
          <button
            type="button"
            onClick={() => void loadDirectory()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5">
          <div className="flex items-center gap-2.5 mb-4">
            <Eye className="w-5 h-5 text-sky-400" />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Live Games (Spectate)</h2>
          </div>

          {liveGames.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6">
              No active online games right now. Start an online match to watch it live!
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-[var(--border-hairline)]">
              {liveGames.map((g) => (
                <div key={g.roomId} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      {g.whiteName} vs {g.blackName}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Room {g.roomId} · {g.isRanked ? 'Ranked' : 'Casual'} · {g.movesCount} plies
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setWatchingId(g.roomId);
                      onWatchUrlChange?.(g.roomId);
                    }}
                    className="px-3 py-1.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-xs font-medium text-white cursor-pointer"
                  >
                    Watch
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto p-3 sm:p-5">
      <button
        type="button"
        onClick={() => {
          setWatchingId(null);
          onWatchUrlChange?.(null);
        }}
        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white mb-3 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Live Games</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
        <section className="flex flex-col items-center gap-2.5 w-full">
          <div className="w-full max-w-[min(86vw,560px)]">
            <ClockBanner
              color="b"
              label={players.b}
              isActiveTurn={turn === 'b'}
              clockMs={clocks.b}
              isTimed={isTimed}
              capturedPieces={[]}
              materialAdvantage={0}
            />
          </div>

          <ChessBoardPanel
            fen={fen}
            turn={turn}
            orientation="white"
            lastMove={lastMove}
            inCheckSquare={null}
            isPlaying={false}
            isPaused={false}
            theme={theme}
            getLegalTargets={() => []}
            isPromotionMove={() => false}
            onMove={() => false}
          />

          <div className="w-full max-w-[min(86vw,560px)]">
            <ClockBanner
              color="w"
              label={players.w}
              isActiveTurn={turn === 'w'}
              clockMs={clocks.w}
              isTimed={isTimed}
              capturedPieces={[]}
              materialAdvantage={0}
            />
          </div>
        </section>

        <aside className="rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
            <span className="text-sm font-bold text-[var(--text-primary)]">
              Spectating {watchingId}
            </span>
            <span className="text-xs px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
              {statusText}
            </span>
          </div>
          <MoveHistory moves={moves} />
        </aside>
      </div>
    </div>
  );
}
