import { useEffect, useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getProfileApi, listGamesApi } from '../lib/api';
import type { ProfileRecord, SavedGameRecord } from '../types/chess';

interface ProfilePageProps {
  onBack: () => void;
  onReplay: (game: SavedGameRecord) => void;
}

export function ProfilePage({ onBack, onReplay }: ProfilePageProps) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [games, setGames] = useState<SavedGameRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const userId = user.id ?? user.sessionId;
      const [prof, list] = await Promise.all([
        getProfileApi(userId, user.name),
        listGamesApi(user.id ?? undefined),
      ]);
      if (active) {
        if (user.isGuest) {
          let wins = 0;
          let losses = 0;
          let draws = 0;
          for (const g of list) {
            const isWhite = g.white_name === user.name;
            const isBlack = g.black_name === user.name;
            if (!isWhite && !isBlack) continue;
            if (g.result === '1/2-1/2') draws++;
            else if ((isWhite && g.result === '1-0') || (isBlack && g.result === '0-1')) wins++;
            else losses++;
          }
          setProfile({ ...prof, wins, losses, draws });
        } else {
          setProfile(prof);
        }
        setGames(list);
        setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [user.id, user.sessionId, user.name]);

  return (
    <div className="w-full max-w-4xl mx-auto p-4 flex flex-col gap-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white w-fit cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Hub</span>
      </button>

      <div className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">{user.name}</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {user.isGuest ? 'Guest Session' : user.email ?? 'Registered Player'}
          </p>
        </div>

        <div className="flex items-center gap-4 text-center">
          <div className="px-3 py-1.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
            <div className="text-base font-bold text-emerald-400">{profile?.wins ?? 0}</div>
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Wins</div>
          </div>
          <div className="px-3 py-1.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
            <div className="text-base font-bold text-red-400">{profile?.losses ?? 0}</div>
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Losses</div>
          </div>
          <div className="px-3 py-1.5 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
            <div className="text-base font-bold text-[var(--text-secondary)]">{profile?.draws ?? 0}</div>
            <div className="text-[10px] uppercase text-[var(--text-muted)]">Draws</div>
          </div>
        </div>
      </div>

      <div className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5">
        <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">Match History</h3>
        {loading ? (
          <p className="text-xs text-[var(--text-muted)] py-4">Loading games...</p>
        ) : games.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-4">
            No completed online or bot games yet.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-[var(--border-hairline)]">
            {games.map((g) => (
              <div
                key={g.id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {g.white_name} vs {g.black_name}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {g.result} · {g.termination} · {g.time_control} ·{' '}
                    {new Date(g.created_at).toLocaleDateString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onReplay(g)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs text-[var(--text-primary)] shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Replay</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
