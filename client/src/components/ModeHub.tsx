import {
  Award,
  Bot,
  Eye,
  EyeOff,
  Globe,
  Grid,
  Puzzle,
  Swords,
  Users,
} from 'lucide-react';
import type { GameMode } from '../types/chess';

interface ModeHubProps {
  onSelectMode: (mode: GameMode) => void;
}

const MODE_ITEMS: Array<{
  mode: GameMode;
  title: string;
  desc: string;
  tag: string;
  icon: typeof Users;
}> = [
  {
    mode: 'local',
    title: 'Local 1v1',
    desc: 'Pass & play on one device with FIDE rules and clocks.',
    tag: 'Over the Board',
    icon: Users,
  },
  {
    mode: 'bot',
    title: 'Play vs. Computer',
    desc: 'Client-side Stockfish engine across 5 difficulty levels.',
    tag: 'Offline AI',
    icon: Bot,
  },
  {
    mode: 'online',
    title: 'Play a Friend Online',
    desc: 'Private 6-character room links, premoves, lag comp & chat.',
    tag: 'Private Room',
    icon: Globe,
  },
  {
    mode: 'ranked',
    title: 'Ranked Matchmaking',
    desc: 'Automated Bullet, Blitz & Rapid queues with Glicko-2.',
    tag: 'Competitive',
    icon: Swords,
  },
  {
    mode: 'puzzles',
    title: 'Tactical Puzzles',
    desc: 'Rating-matched tactics, themes & daily streaks.',
    tag: 'Training',
    icon: Puzzle,
  },
  {
    mode: 'fog',
    title: 'Fog of War',
    desc: 'Dark Chess with server-masked visibility & King capture.',
    tag: 'Variant',
    icon: EyeOff,
  },
  {
    mode: 'fourplayer',
    title: '4-Player Chess',
    desc: '14×14 cross board with FFA & 2v2 Teams.',
    tag: 'Variant',
    icon: Grid,
  },
  {
    mode: 'spectate',
    title: 'Live Games',
    desc: 'Watch active online matches in real time.',
    tag: 'Spectator',
    icon: Eye,
  },
  {
    mode: 'leaderboard',
    title: 'Leaderboards',
    desc: 'Global Glicko-2 rankings across all 6 categories.',
    tag: 'Standings',
    icon: Award,
  },
];

export function ModeHub({ onSelectMode }: ModeHubProps) {
  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-5 mb-6 border-b border-[var(--border-hairline)]">
        <div>
          <p className="text-[11px] font-mono-tabular uppercase tracking-widest text-[var(--accent-brass)] mb-1">
            Clubhouse Lobby
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
            Choose Your Game Mode
          </h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Quiet, distraction-free play across classic, ranked, and variants.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-[4px] overflow-hidden">
        {MODE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.mode}
              type="button"
              onClick={() => onSelectMode(item.mode)}
              className="group text-left bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] p-5 transition-colors duration-150 cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] group-hover:border-[#2F6B4F] group-hover:text-[#2F6B4F] transition-colors">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
                  {item.tag}
                </span>
              </div>
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
