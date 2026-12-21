export interface MoveTelemetry {
  moveTimeMs: number;
  blurCountSinceLastMove: number;
}

export interface FairPlayFlagInput {
  user_id: string;
  game_id: string;
  reason: 'high_accuracy' | 'uniform_timing' | 'excessive_blur';
  details: Record<string, unknown>;
}

export function evaluateFairPlay(
  userId: string,
  gameId: string,
  telemetry: MoveTelemetry[],
): FairPlayFlagInput[] {
  const flags: FairPlayFlagInput[] = [];
  if (telemetry.length < 8) return flags;

  // 1. Excessive tab-blurring immediately before moves
  const totalBlurs = telemetry.reduce((acc, t) => acc + t.blurCountSinceLastMove, 0);
  if (totalBlurs >= Math.max(6, Math.floor(telemetry.length * 0.6))) {
    flags.push({
      user_id: userId,
      game_id: gameId,
      reason: 'excessive_blur',
      details: { totalBlurs, moveCount: telemetry.length },
    });
  }

  // 2. Unnaturally uniform move times (very low coefficient of variation)
  const times = telemetry.map((t) => t.moveTimeMs).filter((ms) => ms > 300);
  if (times.length >= 8) {
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    const variance =
      times.reduce((acc, t) => acc + Math.pow(t - mean, 2), 0) / times.length;
    const stdDev = Math.sqrt(variance);
    if (mean > 1500 && stdDev / mean < 0.12) {
      flags.push({
        user_id: userId,
        game_id: gameId,
        reason: 'uniform_timing',
        details: { meanMs: Math.round(mean), stdDevMs: Math.round(stdDev) },
      });
    }
  }

  return flags;
}
