import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, EyeOff, Flag } from 'lucide-react';
import { io, type Socket } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { SERVER_URL } from '../lib/api';
import type { PieceColor } from '../types/chess';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const PIECE_UNICODE: Record<string, string> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

interface FogStatePayload {
  roomId: string;
  myColor: PieceColor;
  players: { w: string | null; b: string | null };
  visibleSquares: string[];
  visiblePieces: Record<string, { type: string; color: PieceColor }>;
  turn: PieceColor;
  status: 'waiting' | 'playing' | 'king_captured' | 'resigned';
  winner: PieceColor | null;
  lastMoveVisible: { from: string; to: string } | null;
}

export function FogOfWarView({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [fogState, setFogState] = useState<FogStatePayload | null>(null);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fogLiftedLog, setFogLiftedLog] = useState<Array<{ san: string; fen: string }>>([]);
  const [replayIdx, setReplayIdx] = useState(0);

  useEffect(() => {
    const socket = io(SERVER_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('fog_state', (s: FogStatePayload) => {
      setRoomId(s.roomId);
      setFogState(s);
      setSelectedSq(null);
      setErrorMsg(null);
    });

    socket.on('fog_error', (p: { message: string }) => {
      setErrorMsg(p.message);
    });

    socket.on('fog_game_over', (p: { moveLog: Array<{ san: string; fen: string }> }) => {
      setFogLiftedLog(p.moveLog ?? []);
      setReplayIdx(Math.max(0, (p.moveLog?.length ?? 1) - 1));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const handleCreate = () => {
    socketRef.current?.emit(
      'fog_create',
      { playerInfo: { sessionId: user.sessionId, userId: user.id, name: user.name } },
      (res: { roomId: string }) => setRoomId(res.roomId),
    );
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    socketRef.current?.emit('fog_join', {
      roomId: joinCode.trim().toUpperCase(),
      playerInfo: { sessionId: user.sessionId, userId: user.id, name: user.name },
    });
  };

  const visibleSet = useMemo(
    () => new Set(fogState?.visibleSquares ?? []),
    [fogState?.visibleSquares],
  );

  const handleSquareClick = (sq: string) => {
    if (!fogState || fogState.status !== 'playing' || fogState.turn !== fogState.myColor) return;
    const piece = fogState.visiblePieces[sq];
    if (!selectedSq) {
      if (piece && piece.color === fogState.myColor) setSelectedSq(sq);
      return;
    }
    if (selectedSq === sq) {
      setSelectedSq(null);
      return;
    }
    if (piece && piece.color === fogState.myColor) {
      setSelectedSq(sq);
      return;
    }
    socketRef.current?.emit('fog_move', {
      roomId: fogState.roomId,
      from: selectedSq,
      to: sq,
      promotion: 'q',
    });
    setSelectedSq(null);
  };

  if (!roomId || !fogState) {
    return (
      <div className="w-full max-w-xl mx-auto p-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Hub</span>
        </button>

        <div className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[4px] bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <EyeOff className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Fog of War (Dark Chess)</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Server-masked visibility. Capture the King to win!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCreate}
            className="w-full py-2.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-white text-sm font-semibold cursor-pointer"
          >
            Create Fog of War Room
          </button>

          <form onSubmit={handleJoin} className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              placeholder="Enter Fog Room Code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 px-3 py-2 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono text-sm uppercase text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] text-sm text-[var(--text-primary)] cursor-pointer"
            >
              Join
            </button>
          </form>
          {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
        </div>
      </div>
    );
  }

  const orderedRanks = fogState.myColor === 'b' ? [...RANKS].reverse() : RANKS;
  const orderedFiles = fogState.myColor === 'b' ? [...FILES].reverse() : FILES;

  return (
    <div className="w-full max-w-4xl mx-auto p-3 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Hub</span>
        </button>
        <span className="font-mono text-xs px-2.5 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
          Fog Room: {fogState.roomId} · You: {fogState.myColor === 'w' ? 'White' : 'Black'}
        </span>
      </div>

      {errorMsg && (
        <div className="mb-3 px-3 py-2 rounded-[4px] bg-red-950/70 border border-red-700/60 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        <div className="w-full max-w-[min(88vw,520px)] mx-auto aspect-square grid grid-cols-8 grid-rows-8 rounded-[4px] overflow-hidden border border-[var(--border-hairline)] shadow-2xl">
          {orderedRanks.map((r, ri) =>
            orderedFiles.map((f, fi) => {
              const sq = `${f}${r}`;
              const isDark = (ri + fi) % 2 === 1;
              const isVisible = visibleSet.has(sq);
              const piece = isVisible ? fogState.visiblePieces[sq] : undefined;
              const isSelected = selectedSq === sq;

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareClick(sq)}
                  onDragOver={(e) => {
                    if (isVisible) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromSq = e.dataTransfer.getData('text/plain');
                    if (fromSq && fromSq !== sq && fogState.status === 'playing' && fogState.turn === fogState.myColor) {
                      socketRef.current?.emit('fog_move', {
                        roomId: fogState.roomId,
                        from: fromSq,
                        to: sq,
                        promotion: 'q',
                      });
                      setSelectedSq(null);
                    }
                  }}
                  className={`relative flex items-center justify-center text-3xl sm:text-4xl select-none cursor-pointer ${
                    !isVisible
                      ? 'fog-veil text-transparent'
                      : isSelected
                        ? 'bg-[#C99A49]/50'
                        : isDark
                          ? 'bg-[#9C7652]'
                          : 'bg-[#E6D5B8]'
                  }`}
                >
                  {piece && (
                    <span
                      draggable={fogState.status === 'playing' && fogState.turn === fogState.myColor && piece.color === fogState.myColor}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', sq);
                        setSelectedSq(sq);
                      }}
                      className={`${piece.color === 'w' ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]' : 'text-neutral-950'} ${
                        fogState.status === 'playing' && fogState.turn === fogState.myColor && piece.color === fogState.myColor
                          ? 'cursor-grab active:cursor-grabbing'
                          : ''
                      }`}
                    >
                      {PIECE_UNICODE[`${piece.color}${piece.type}`]}
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>

        <aside className="rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex flex-col gap-3">
          <div className="text-sm font-bold text-[var(--text-primary)]">
            {fogState.status === 'waiting'
              ? 'Waiting for opponent...'
              : fogState.status === 'playing'
                ? fogState.turn === fogState.myColor
                  ? 'Your Turn'
                  : 'Opponent Turn'
                : `${fogState.winner === 'w' ? 'White' : 'Black'} Wins!`}
          </div>

          <button
            type="button"
            disabled={fogState.status !== 'playing'}
            onClick={() => socketRef.current?.emit('fog_resign', { roomId: fogState.roomId })}
            className="inline-flex items-center justify-center gap-1.5 py-2 rounded-[4px] bg-neutral-800 hover:bg-red-900/70 disabled:opacity-40 text-xs cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Resign</span>
          </button>

          {fogLiftedLog.length > 0 && (
            <div className="rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 flex flex-col gap-2">
              <div className="text-xs font-semibold text-indigo-300">
                Fog Lifted Replay ({replayIdx + 1}/{fogLiftedLog.length})
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setReplayIdx((i) => Math.max(0, i - 1))}
                  className="p-1.5 rounded bg-neutral-800 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono text-xs">{fogLiftedLog[replayIdx]?.san}</span>
                <button
                  type="button"
                  onClick={() => setReplayIdx((i) => Math.min(fogLiftedLog.length - 1, i + 1))}
                  className="p-1.5 rounded bg-neutral-800 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
