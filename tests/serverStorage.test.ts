import { describe, expect, it } from 'vitest';
import {
  getGameById,
  getOrCreateProfile,
  isMongoEnabled,
  listGames,
  saveCompletedGame,
} from '../server/src/storage';

describe('server storage (MongoDB with in-memory fallback)', () => {
  it('saves, lists, and fetches games and updates profile W/L/D stats', async () => {
    expect(isMongoEnabled()).toBe(false);

    const saved = await saveCompletedGame({
      white_player_id: 'user-mongo-1',
      black_player_id: null,
      white_name: 'Alice',
      black_name: 'Stockfish (Lvl 2)',
      mode: 'bot',
      time_control: 'untimed',
      result: '1-0',
      termination: 'checkmate',
      pgn: '1. e4 e5',
      final_fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    });

    expect(saved.id).toBeTruthy();

    const fetched = await getGameById(saved.id);
    expect(fetched?.white_name).toBe('Alice');

    const games = await listGames('user-mongo-1');
    expect(games.some((g) => g.id === saved.id)).toBe(true);

    const profile = await getOrCreateProfile('user-mongo-1', 'Alice');
    expect(profile.wins).toBeGreaterThanOrEqual(1);
  });
});
