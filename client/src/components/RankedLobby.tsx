import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Swords } from 'lucide-react';
import { io, type Socket } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { SERVER_URL } from '../lib/api';
import type { TimeControl } from '../types/chess';

interface RankedOption {
  id: string;
  label: string;
  category: 'Bullet' | 'Blitz' | 'Rapid';
  queueKey: string;
  timeControl: TimeControl;
}

const RANKED_OPTIONS: RankedOption[] = [
  { id: '1+0', label: '1+0', category: 'Bullet', queueKey: 'bullet:1+0', timeControl: { initialMs: 60_000, incrementMs: 0 } },
  { id: '1+1', label: '1+1', category: 'Bullet', queueKey: 'bullet:1+1', timeControl: { initialMs: 60_000, incrementMs: 1_000 } },
  { id: '2+1', label: '2+1', category: 'Bullet', queueKey: 'bullet:2+1', timeControl: { initialMs: 120_000, incrementMs: 1_000 } },
  { id: '3+0', label: '3+0', category: 'Blitz', queueKey: 'blitz:3+0', timeControl: { initialMs: 180_000, incrementMs: 0 } },
  { id: '3+2', label: '3+2', category: 'Blitz', queueKey: 'blitz:3+2', timeControl: { initialMs: 180_000, incrementMs: 2_000 } },
  { id: '5+0', label: '5+0', category: 'Blitz', queueKey: 'blitz:5+0', timeControl: { initialMs: 300_000, incrementMs: 0 } },
  { id: '5+3', label: '5+3', category: 'Blitz', queueKey: 'blitz:5+3', timeControl: { initialMs: 300_000, incrementMs: 3_000 } },
  { id: '10+0', label: '10+0', category: 'Rapid', queueKey: 'rapid:10+0', timeControl: { initialMs: 600_000, incrementMs: 0 } },
  { id: '10+5', label: '10+5', category: 'Rapid', queueKey: 'rapid:10+5', timeControl: { initialMs: 600_000, incrementMs: 5_000 } },
  { id: '15+10', label: '15+10', category: 'Rapid', queueKey: 'rapid:15+10', timeControl: { initialMs: 900_000, incrementMs: 10_000 } },
];

interface RankedLobbyProps {
  onBack: () => void;
  onMatchFound: (roomId: string) => void;
}

export function RankedLobby({ onBack, onMatchFound }: RankedLobbyProps) {
  const { user } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const [selected, setSelected] = useState<RankedOption>(RANKED_OPTIONS[3]); // 3+0 Blitz
  const [searching, setSearching] = useState(false);
  const [waitSec, setWaitSec] = useState(0);
  const [myRating, setMyRating] = useState<number | null>(null);

  useEffect(() => {
    const socket = io(SERVER_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('queue_joined', (payload: { rating: number }) => {
      setMyRating(payload.rating);
      setSearching(true);
      setWaitSec(0);
    });

    socket.on('queue_left', () => {
      setSearching(false);
      setWaitSec(0);
    });

    socket.on('match_found', (payload: { roomId: string }) => {
      setSearching(false);
      onMatchFound(payload.roomId);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [onMatchFound]);

  useEffect(() => {
    if (!searching) return;
    const t = setInterval(() => setWaitSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [searching]);

  const currentWindow = Math.min(300, 50 + Math.floor(waitSec / 5) * 50);

  const handleToggleQueue = () => {
    const socket = socketRef.current;
    if (!socket) return;
    if (searching) {
      socket.emit('leave_queue');
    } else {
      socket.emit('join_queue', {
        queueKey: selected.queueKey,
        timeControl: selected.timeControl,
        playerInfo: {
          sessionId: user.sessionId,
          userId: user.id ?? user.sessionId,
          name: user.name,
        },
      });
    }
  };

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

      <div className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[4px] bg-rose-500/15 text-rose-400 flex items-center justify-center">
            <Swords className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Ranked Matchmaking</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Glicko-2 rated queues across Bullet, Blitz, and Rapid
            </p>
          </div>
        </div>

        {(['Bullet', 'Blitz', 'Rapid'] as const).map((cat) => (
          <div key={cat}>
            <p className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">{cat}</p>
            <div className="grid grid-cols-4 gap-2">
              {RANKED_OPTIONS.filter((o) => o.category === cat).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={searching}
                  onClick={() => setSelected(opt)}
                  className={`py-2 rounded-[4px] text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                    selected.id === opt.id
                      ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                      : 'bg-neutral-950 border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-neutral-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ))}

        {searching && (
          <div className="px-4 py-3 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-rose-300">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                Searching {selected.label} ({waitSec}s) · Rating {myRating ?? 1200} ±{currentWindow}
              </span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleToggleQueue}
          className={`w-full py-3 rounded-[4px] font-semibold text-sm text-white cursor-pointer ${
            searching ? 'bg-neutral-700 hover:bg-neutral-600' : 'bg-[#2F6B4F] hover:bg-[#397E5E]'
          }`}
        >
          {searching ? 'Cancel Search' : `Play Ranked (${selected.label})`}
        </button>
      </div>
    </div>
  );
}
