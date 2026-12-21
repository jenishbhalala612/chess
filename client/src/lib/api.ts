import type { ProfileRecord, SavedGameRecord } from '../types/chess';

export const SERVER_URL =
  (import.meta.env.VITE_SERVER_URL as string | undefined) ?? 'http://localhost:3001';

const LOCAL_GAMES_KEY = 'chess_l2_saved_games_v1';

function loadLocalGames(): SavedGameRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_GAMES_KEY);
    return raw ? (JSON.parse(raw) as SavedGameRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalGame(record: SavedGameRecord): void {
  try {
    const existing = loadLocalGames();
    existing.unshift(record);
    localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify(existing.slice(0, 50)));
  } catch {
    // Ignore storage errors
  }
}

export async function saveCompletedGameApi(
  input: Omit<SavedGameRecord, 'id' | 'created_at'>,
): Promise<SavedGameRecord> {
  const localFallback: SavedGameRecord = {
    ...input,
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `local-${Date.now()}`,
    created_at: new Date().toISOString(),
  };

  try {
    const res = await fetch(`${SERVER_URL}/api/games`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (res.ok) {
      const data = (await res.json()) as { game: SavedGameRecord };
      saveLocalGame(data.game);
      return data.game;
    }
  } catch {
    // Server offline — save locally
  }

  saveLocalGame(localFallback);
  return localFallback;
}

export async function listGamesApi(userId?: string): Promise<SavedGameRecord[]> {
  try {
    const url = userId
      ? `${SERVER_URL}/api/games?userId=${encodeURIComponent(userId)}`
      : `${SERVER_URL}/api/games`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as { games: SavedGameRecord[] };
      if (data.games.length > 0) return data.games;
    }
  } catch {
    // Fallback to localStorage
  }

  const local = loadLocalGames();
  return userId
    ? local.filter((g) => g.white_player_id === userId || g.black_player_id === userId)
    : local;
}

export async function getGameByIdApi(id: string): Promise<SavedGameRecord | null> {
  try {
    const res = await fetch(`${SERVER_URL}/api/games/${encodeURIComponent(id)}`);
    if (res.ok) {
      const data = (await res.json()) as { game: SavedGameRecord };
      return data.game;
    }
  } catch {
    // Fallback to localStorage
  }
  return loadLocalGames().find((g) => g.id === id) ?? null;
}

export async function getProfileApi(
  userId: string,
  username?: string,
): Promise<ProfileRecord> {
  try {
    const q = username ? `?username=${encodeURIComponent(username)}` : '';
    const res = await fetch(`${SERVER_URL}/api/profile/${encodeURIComponent(userId)}${q}`);
    if (res.ok) {
      const data = (await res.json()) as { profile: ProfileRecord };
      return data.profile;
    }
  } catch {
    // Fallback
  }

  const games = loadLocalGames().filter(
    (g) => g.white_player_id === userId || g.black_player_id === userId,
  );
  let wins = 0;
  let losses = 0;
  let draws = 0;
  for (const g of games) {
    const isWhite = g.white_player_id === userId;
    if (g.result === '1/2-1/2') draws++;
    else if ((isWhite && g.result === '1-0') || (!isWhite && g.result === '0-1')) wins++;
    else losses++;
  }
  return {
    id: userId,
    username: username ?? 'Player',
    avatar_url: null,
    wins,
    losses,
    draws,
    created_at: new Date().toISOString(),
  };
}

import type {
  LiveGameSummary,
  PuzzleItem,
  RatingCategory,
  RatingHistoryDoc,
  UserRatingDoc,
} from '../types/chess';

export async function fetchLeaderboardApi(
  category: RatingCategory,
): Promise<UserRatingDoc[]> {
  try {
    const res = await fetch(`${SERVER_URL}/api/leaderboard/${category}`);
    if (res.ok) {
      const data = (await res.json()) as { entries: UserRatingDoc[] };
      return data.entries;
    }
  } catch {
    // ignore
  }
  return [];
}

export async function fetchUserRatingsApi(
  userId: string,
): Promise<{ ratings: UserRatingDoc[]; history: RatingHistoryDoc[] }> {
  try {
    const res = await fetch(`${SERVER_URL}/api/ratings/${encodeURIComponent(userId)}`);
    if (res.ok) {
      return (await res.json()) as {
        ratings: UserRatingDoc[];
        history: RatingHistoryDoc[];
      };
    }
  } catch {
    // ignore
  }
  return { ratings: [], history: [] };
}

export async function fetchLiveGamesApi(): Promise<LiveGameSummary[]> {
  try {
    const res = await fetch(`${SERVER_URL}/api/live-games`);
    if (res.ok) {
      const data = (await res.json()) as { games: LiveGameSummary[] };
      return data.games;
    }
  } catch {
    // ignore
  }
  return [];
}

export async function fetchNextPuzzleApi(params: {
  theme?: string;
  userId?: string;
  excludeId?: string;
}): Promise<{
  puzzle: PuzzleItem;
  userRating: number;
  streak: { streak: number; best_streak: number };
} | null> {
  try {
    const qs = new URLSearchParams();
    if (params.theme) qs.set('theme', params.theme);
    if (params.userId) qs.set('userId', params.userId);
    if (params.excludeId) qs.set('excludeId', params.excludeId);
    const res = await fetch(`${SERVER_URL}/api/puzzles/next?${qs.toString()}`);
    if (res.ok) {
      return (await res.json()) as {
        puzzle: PuzzleItem;
        userRating: number;
        streak: { streak: number; best_streak: number };
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export async function submitPuzzleAttemptApi(payload: {
  userId: string;
  username: string;
  puzzleRating: number;
  solved: boolean;
}): Promise<{
  rating: number;
  streak: { streak: number; best_streak: number };
} | null> {
  try {
    const res = await fetch(`${SERVER_URL}/api/puzzles/attempt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return (await res.json()) as {
        rating: number;
        streak: { streak: number; best_streak: number };
      };
    }
  } catch {
    // ignore
  }
  return null;
}
