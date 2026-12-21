import type { TimeControlPreset } from '../types/chess';

export const TIME_CONTROL_PRESETS: TimeControlPreset[] = [
  { id: 'untimed', label: 'Untimed', category: 'Untimed', timeControl: null },
  {
    id: '1+0',
    label: '1+0',
    category: 'Bullet',
    timeControl: { initialMs: 60_000, incrementMs: 0 },
  },
  {
    id: '2+1',
    label: '2+1',
    category: 'Bullet',
    timeControl: { initialMs: 120_000, incrementMs: 1_000 },
  },
  {
    id: '3+0',
    label: '3+0',
    category: 'Blitz',
    timeControl: { initialMs: 180_000, incrementMs: 0 },
  },
  {
    id: '5+0',
    label: '5+0',
    category: 'Blitz',
    timeControl: { initialMs: 300_000, incrementMs: 0 },
  },
  {
    id: '5+3',
    label: '5+3',
    category: 'Blitz',
    timeControl: { initialMs: 300_000, incrementMs: 3_000 },
  },
  {
    id: '10+0',
    label: '10+0',
    category: 'Rapid',
    timeControl: { initialMs: 600_000, incrementMs: 0 },
  },
  {
    id: '15+10',
    label: '15+10',
    category: 'Rapid',
    timeControl: { initialMs: 900_000, incrementMs: 10_000 },
  },
];

export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 20_000) {
    const tenths = Math.floor(clamped / 100);
    const secs = Math.floor(tenths / 10);
    const dec = tenths % 10;
    return `${secs}.${dec}`;
  }
  const totalSeconds = Math.ceil(clamped / 1_000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
