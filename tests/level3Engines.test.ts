import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { FogOfWarEngine } from '../shared/fogOfWarEngine';
import { FourPlayerEngine, isPlayableSquare } from '../shared/fourPlayerEngine';
import { DEFAULT_GLICKO, updateGlicko2 } from '../server/src/glicko2';
import { MatchmakingQueue } from '../server/src/matchmaking';
import { evaluateFairPlay } from '../server/src/antiCheat';
import { CURATED_PUZZLES } from '../server/src/puzzlesData';

describe('Level 3 Engines & Algorithms', () => {
  it('FogOfWarEngine hides distant opponent pieces and ends on king capture', () => {
    const fog = new FogOfWarEngine();
    const whiteVis = fog.getPlayerVisibility('w');
    // White sees ranks 1,2,3,4 (own pieces + pawn reach) but NOT Black's back rank (e8)
    expect(whiteVis.visibleSquares).toContain('e2');
    expect(whiteVis.visibleSquares).toContain('e4');
    expect(whiteVis.visibleSquares).not.toContain('e8');
    expect(whiteVis.visiblePieces['e8']).toBeUndefined();

    // King capture scenario
    const endFog = new FogOfWarEngine('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1');
    const res = endFog.makeMove('e2', 'e8');
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.capturedKing).toBe(true);
    expect(endFog.status).toBe('king_captured');
    expect(endFog.winner).toBe('w');
  });

  it('FourPlayerEngine has 160 playable squares, rotates turns, and handles elimination', () => {
    let playableCount = 0;
    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < 14; c++) {
        if (isPlayableSquare(r, c)) playableCount++;
      }
    }
    expect(playableCount).toBe(160);

    const engine = new FourPlayerEngine('ffa');
    expect(engine.turn).toBe('red');
    expect(engine.makeMove({ fromRow: 12, fromCol: 4, toRow: 10, toCol: 4 }).ok).toBe(true);
    expect(engine.turn).toBe('blue');

    // Eliminate yellow; turn should skip yellow when green moves next
    engine.eliminatePlayer('yellow');
    expect(engine.eliminated.has('yellow')).toBe(true);
    expect(engine.makeMove({ fromRow: 4, fromCol: 1, toRow: 4, toCol: 3 }).ok).toBe(true);
    expect(engine.turn).toBe('green');
  });

  it('Glicko-2 updates ratings upward on win and downward on loss', () => {
    const win = updateGlicko2(DEFAULT_GLICKO, DEFAULT_GLICKO, 1);
    const loss = updateGlicko2(DEFAULT_GLICKO, DEFAULT_GLICKO, 0);
    expect(win.rating).toBeGreaterThan(1200);
    expect(loss.rating).toBeLessThan(1200);
    expect(win.rd).toBeLessThan(350);
  });

  it('MatchmakingQueue widens window and pairs atomically', () => {
    const q = new MatchmakingQueue();
    const t0 = 1_000_000;
    q.enqueue({
      socketId: 's1',
      sessionId: 'u1',
      userId: 'u1',
      name: 'P1',
      rating: 1200,
      queueKey: 'blitz:3+0',
      joinedAt: t0,
    });
    q.enqueue({
      socketId: 's2',
      sessionId: 'u2',
      userId: 'u2',
      name: 'P2',
      rating: 1320,
      queueKey: 'blitz:3+0',
      joinedAt: t0,
    });

    // At t0, diff=120 > ±50 -> no match
    expect(q.popMatches('blitz:3+0', t0)).toHaveLength(0);
    // After 10s, window = 50 + 2*50 = 150 >= 120 -> match!
    const pairs = q.popMatches('blitz:3+0', t0 + 10_000);
    expect(pairs).toHaveLength(1);
    expect(q.getQueueSize('blitz:3+0')).toBe(0);
  });

  it('Anti-cheat flags excessive tab-blur and uniform timing', () => {
    const telemetry = Array.from({ length: 10 }, () => ({
      moveTimeMs: 3000,
      blurCountSinceLastMove: 1,
    }));
    const flags = evaluateFairPlay('u1', 'g1', telemetry);
    expect(flags.some((f) => f.reason === 'excessive_blur')).toBe(true);
    expect(flags.some((f) => f.reason === 'uniform_timing')).toBe(true);
  });

  it('All curated puzzles have valid FENs and legal solution moves', () => {
    for (const p of CURATED_PUZZLES) {
      const chess = new Chess(p.fen);
      for (const uci of p.moves) {
        const move = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? uci[4] : undefined,
        });
        expect(move, `Puzzle ${p.id} failed move ${uci}`).toBeTruthy();
      }
    }
  });
});
