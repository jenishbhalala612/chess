import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Crown, Users } from 'lucide-react';
import { io, type Socket } from 'socket.io-client';
import {
  FOUR_TURN_ORDER,
  FourPlayerEngine,
  isPlayableSquare,
  type FourPiece,
  type FourPlayerColor,
  type FourPlayerSubMode,
} from '../../../shared/fourPlayerEngine';
import { useAuth } from '../context/AuthContext';
import { SERVER_URL } from '../lib/api';

const PIECE_UNICODE: Record<string, string> = {
  p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚',
};

const COLOR_CLASSES: Record<FourPlayerColor, string> = {
  red: 'text-[#B83B3B]',
  blue: 'text-[#3B6EA5]',
  yellow: 'text-[#C99A49]',
  green: 'text-[#3A7D56]',
};

export function FourPlayerView({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [subMode, setSubMode] = useState<FourPlayerSubMode>('ffa');
  const [modeType, setModeType] = useState<'menu' | 'local' | 'online'>('menu');

  // Local engine state
  const localEngineRef = useRef<FourPlayerEngine>(new FourPlayerEngine('ffa'));
  const [, setTick] = useState(0);
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);

  // Online 4P state
  const socketRef = useRef<Socket | null>(null);
  const [onlineRoomId, setOnlineRoomId] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [onlineState, setOnlineState] = useState<{
    roomId: string;
    board: Array<Array<FourPiece | null>>;
    turn: FourPlayerColor;
    status: string;
    scores: Record<FourPlayerColor, number>;
    winner: string | null;
    players: Record<FourPlayerColor, { name: string; sessionId: string } | null>;
  } | null>(null);

  useEffect(() => {
    if (modeType !== 'online') return;
    const socket = io(SERVER_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('four_state', (s) => {
      setOnlineRoomId(s.roomId);
      setOnlineState(s);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [modeType]);

  const startLocal = (sub: FourPlayerSubMode) => {
    setSubMode(sub);
    localEngineRef.current = new FourPlayerEngine(sub);
    setSelected(null);
    setModeType('local');
    setTick((t) => t + 1);
  };

  const board = modeType === 'online' && onlineState ? onlineState.board : localEngineRef.current.board;
  const turn = modeType === 'online' && onlineState ? onlineState.turn : localEngineRef.current.turn;
  const scores = modeType === 'online' && onlineState ? onlineState.scores : localEngineRef.current.scores;
  const winner = modeType === 'online' && onlineState ? onlineState.winner : localEngineRef.current.winner;

  const legalTargets = useMemo(() => {
    if (!selected || modeType !== 'local') return [];
    return localEngineRef.current.getLegalTargets(selected.row, selected.col);
  }, [selected, modeType, turn]);

  const handleCellClick = (row: number, col: number) => {
    if (!isPlayableSquare(row, col)) return;

    if (modeType === 'local') {
      const eng = localEngineRef.current;
      if (eng.status !== 'playing') return;
      const cell = eng.board[row][col];
      if (selected) {
        const res = eng.makeMove({
          fromRow: selected.row,
          fromCol: selected.col,
          toRow: row,
          toCol: col,
        });
        if (res.ok) {
          setSelected(null);
          setTick((t) => t + 1);
          return;
        }
      }
      if (cell && !cell.dead && cell.color === eng.turn) {
        setSelected({ row, col });
      } else {
        setSelected(null);
      }
      return;
    }

    if (modeType === 'online' && onlineState) {
      if (!selected) {
        if (board[row][col]) setSelected({ row, col });
        return;
      }
      socketRef.current?.emit('four_move', {
        roomId: onlineState.roomId,
        move: { fromRow: selected.row, fromCol: selected.col, toRow: row, toCol: col },
      });
      setSelected(null);
    }
  };

  if (modeType === 'menu') {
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
            <div className="w-10 h-10 rounded-[4px] bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">4-Player Chess (14×14 Cross)</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Red → Blue → Yellow → Green clockwise rotation
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => startLocal('ffa')}
              className="py-2.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-white text-xs font-semibold cursor-pointer"
            >
              Local Pass &amp; Play (FFA)
            </button>
            <button
              type="button"
              onClick={() => startLocal('teams')}
              className="py-2.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-white text-xs font-semibold cursor-pointer"
            >
              Local Pass &amp; Play (2v2 Teams)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setModeType('online')}
            className="w-full py-2.5 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
          >
            Online 4-Player Room
          </button>
        </div>
      </div>
    );
  }

  if (modeType === 'online' && !onlineRoomId) {
    return (
      <div className="w-full max-w-md mx-auto p-4">
        <button
          type="button"
          onClick={() => setModeType('menu')}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <div className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 flex flex-col gap-3">
          <h2 className="text-base font-bold text-[var(--text-primary)]">Online 4-Player Lobby</h2>
          <button
            type="button"
            onClick={() =>
              socketRef.current?.emit(
                'four_create',
                { playerInfo: { sessionId: user.sessionId, userId: user.id, name: user.name }, subMode },
                (res: { roomId: string }) => setOnlineRoomId(res.roomId),
              )
            }
            className="w-full py-2.5 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-white text-sm font-semibold cursor-pointer"
          >
            Create 4-Player Room
          </button>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              placeholder="Room Code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 px-3 py-2 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono text-sm uppercase text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() =>
                socketRef.current?.emit('four_join', {
                  roomId: joinCode.trim().toUpperCase(),
                  playerInfo: { sessionId: user.sessionId, userId: user.id, name: user.name },
                })
              }
              className="px-4 py-2 rounded-[4px] bg-neutral-800 text-sm text-[var(--text-primary)] cursor-pointer"
            >
              Join
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto p-3 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Hub</span>
        </button>
        <div className="text-xs font-mono text-[var(--text-secondary)]">
          {onlineRoomId ? `Room: ${onlineRoomId}` : `Local 4-Player (${subMode.toUpperCase()})`}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        {/* 14x14 Cross Grid */}
        <div className="w-full max-w-[min(92vw,580px)] mx-auto aspect-square grid grid-cols-14 grid-rows-14 gap-px bg-neutral-950 p-1 rounded-[4px] border border-[var(--border-hairline)]">
          {board.map((rowArr, r) =>
            rowArr.map((cell, c) => {
              if (!isPlayableSquare(r, c)) {
                return <div key={`${r}-${c}`} className="bg-neutral-950" />;
              }
              const isDark = (r + c) % 2 === 1;
              const isSelected = selected?.row === r && selected?.col === c;
              const isTarget = legalTargets.some((t) => t.row === r && t.col === c);

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const raw = e.dataTransfer.getData('text/plain');
                    if (!raw) return;
                    const [fr, fc] = raw.split(',').map(Number);
                    if (Number.isNaN(fr) || Number.isNaN(fc)) return;
                    if (modeType === 'local') {
                      const eng = localEngineRef.current;
                      if (eng.status !== 'playing') return;
                      const res = eng.makeMove({ fromRow: fr, fromCol: fc, toRow: r, toCol: c });
                      if (res.ok) {
                        setSelected(null);
                        setTick((t) => t + 1);
                      }
                    } else if (modeType === 'online' && onlineState) {
                      socketRef.current?.emit('four_move', {
                        roomId: onlineState.roomId,
                        move: { fromRow: fr, fromCol: fc, toRow: r, toCol: c },
                      });
                      setSelected(null);
                    }
                  }}
                  className={`relative flex items-center justify-center text-base sm:text-xl leading-none cursor-pointer ${
                    isSelected
                      ? 'bg-[#C99A49]/45'
                      : isDark
                        ? 'bg-[#9C7652]'
                        : 'bg-[#E6D5B8]'
                  }`}
                >
                  {cell && (
                    <span
                      draggable={!cell.dead && (modeType === 'online' || cell.color === turn)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', `${r},${c}`);
                        setSelected({ row: r, col: c });
                      }}
                      className={`drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)] ${
                        cell.dead
                          ? 'text-[#55524C] opacity-60'
                          : `${COLOR_CLASSES[cell.color]} cursor-grab active:cursor-grabbing`
                      }`}
                    >
                      {PIECE_UNICODE[cell.type]}
                    </span>
                  )}
                  {isTarget && (
                    <span className="absolute w-2.5 h-2.5 rounded-full bg-[#161512]/35 pointer-events-none" />
                  )}
                </button>
              );
            }),
          )}
        </div>

        <aside className="rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[var(--text-primary)]">Turn &amp; Scores</span>
            {winner && (
              <span className="inline-flex items-center gap-1 text-xs text-amber-300 font-bold">
                <Crown className="w-3.5 h-3.5" />
                {winner}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {FOUR_TURN_ORDER.map((c) => (
              <div
                key={c}
                className={`p-2.5 rounded-[4px] border text-xs ${
                  turn === c && !winner
                    ? 'bg-neutral-800 border-emerald-500'
                    : 'bg-neutral-950 border-[var(--border-hairline)]'
                }`}
              >
                <div className={`font-bold capitalize ${COLOR_CLASSES[c]}`}>{c}</div>
                <div className="text-[var(--text-secondary)] font-mono">Score: {scores[c]}</div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
