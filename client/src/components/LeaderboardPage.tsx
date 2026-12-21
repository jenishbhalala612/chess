import { useEffect, useState } from 'react';
import { ArrowLeft, Award } from 'lucide-react';
import { fetchLeaderboardApi } from '../lib/api';
import type { RatingCategory, UserRatingDoc } from '../types/chess';

const CATEGORIES: Array<{ id: RatingCategory; label: string }> = [
  { id: 'bullet', label: 'Bullet' },
  { id: 'blitz', label: 'Blitz' },
  { id: 'rapid', label: 'Rapid' },
  { id: 'puzzle', label: 'Puzzles' },
  { id: 'fog', label: 'Fog of War' },
  { id: '4player', label: '4-Player' },
];

export function LeaderboardPage({ onBack }: { onBack: () => void }) {
  const [category, setCategory] = useState<RatingCategory>('blitz');
  const [entries, setEntries] = useState<UserRatingDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchLeaderboardApi(category).then((list) => {
      if (active) {
        setEntries(list);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [category]);

  return (
    <div className="w-full max-w-3xl mx-auto p-4 flex flex-col gap-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-white w-fit cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Hub</span>
      </button>

      <div className="rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <Award className="w-5 h-5 text-amber-400" />
          <h2 className="text-lg font-bold text-[var(--text-primary)]">Glicko-2 Leaderboards</h2>
        </div>

        <div className="flex flex-wrap gap-1.5 mb-4">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-medium border cursor-pointer ${
                category === c.id
                  ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                  : 'bg-neutral-950 border-[var(--border-hairline)] text-[var(--text-secondary)]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="text-xs text-[var(--text-muted)] py-6">Loading leaderboard...</p>
        ) : entries.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-6">
            No ranked games played in this category yet.
          </p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                <th className="py-2 w-12">#</th>
                <th className="py-2">Player</th>
                <th className="py-2 text-right">Rating</th>
                <th className="py-2 text-right">RD</th>
                <th className="py-2 text-right">Games</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]/70">
              {entries.map((e, idx) => (
                <tr key={e.user_id}>
                  <td className="py-2 text-[var(--text-secondary)]">{idx + 1}</td>
                  <td className="py-2 font-medium text-[var(--text-primary)]">{e.username}</td>
                  <td className="py-2 text-right font-mono font-bold text-amber-300">
                    {e.rating}
                  </td>
                  <td className="py-2 text-right font-mono text-[var(--text-secondary)]">±{e.rd}</td>
                  <td className="py-2 text-right text-[var(--text-secondary)]">{e.games_played}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
