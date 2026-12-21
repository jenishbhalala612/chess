import { MongoClient, type Collection, type Db } from 'mongodb';
import { randomUUID } from 'node:crypto';
import type { ProfileRecord, SavedGameRecord } from './types.js';
import { DEFAULT_GLICKO, type GlickoTuple, type RatingCategory } from './glicko2.js';
import type { FairPlayFlagInput } from './antiCheat.js';

export interface UserRatingDoc extends GlickoTuple {
  user_id: string;
  username: string;
  category: RatingCategory;
  updated_at: string;
}

export interface RatingHistoryDoc {
  user_id: string;
  category: RatingCategory;
  rating: number;
  recorded_at: string;
}

export interface PuzzleStreakDoc {
  user_id: string;
  streak: number;
  best_streak: number;
  last_solved_date: string | null;
}

const memoryGames: SavedGameRecord[] = [];
const memoryProfiles = new Map<string, ProfileRecord>();
const memoryRatings = new Map<string, UserRatingDoc>();
const memoryRatingHistory: RatingHistoryDoc[] = [];
const memoryFlags: Array<FairPlayFlagInput & { id: string; created_at: string }> = [];
const memoryStreaks = new Map<string, PuzzleStreakDoc>();

let client: MongoClient | null = null;
let db: Db | null = null;

function gamesCol(): Collection<SavedGameRecord> | null {
  return db ? db.collection<SavedGameRecord>('games') : null;
}

function profilesCol(): Collection<ProfileRecord> | null {
  return db ? db.collection<ProfileRecord>('profiles') : null;
}

export function isMongoEnabled(): boolean {
  return db !== null;
}

export async function connectDatabase(): Promise<boolean> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return false;

  const dbName = process.env.MONGODB_DB_NAME ?? 'chess_platform';
  try {
    client = new MongoClient(uri);
    await client.connect();
    db = client.db(dbName);
    await Promise.all([
      db.collection('games').createIndex({ created_at: -1 }),
      db.collection('games').createIndex({ white_player_id: 1 }),
      db.collection('games').createIndex({ black_player_id: 1 }),
      db.collection('profiles').createIndex({ id: 1 }, { unique: true }),
      db.collection('user_ratings').createIndex({ user_id: 1, category: 1 }, { unique: true }),
      db.collection('user_ratings').createIndex({ category: 1, rating: -1 }),
      db.collection('rating_history').createIndex({ user_id: 1, category: 1, recorded_at: 1 }),
    ]);
    console.log(`Connected to MongoDB database: ${dbName}`);
    return true;
  } catch (err) {
    console.warn('MongoDB connection failed, using in-memory fallback:', err);
    client = null;
    db = null;
    return false;
  }
}

export async function closeDatabase(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

export async function saveCompletedGame(
  input: Omit<SavedGameRecord, 'id' | 'created_at'>,
): Promise<SavedGameRecord> {
  const record: SavedGameRecord = {
    ...input,
    id: randomUUID(),
    created_at: new Date().toISOString(),
  };

  const col = gamesCol();
  if (col) {
    await col.insertOne({ ...record });
    await updateStatsForGame(record);
    return record;
  }

  memoryGames.unshift(record);
  await updateStatsForGame(record);
  return record;
}

async function updateStatsForGame(
  game: Omit<SavedGameRecord, 'id' | 'created_at'>,
): Promise<void> {
  const updates: Array<{ id: string | null; outcome: 'win' | 'loss' | 'draw' }> = [
    {
      id: game.white_player_id,
      outcome:
        game.result === '1-0' ? 'win' : game.result === '0-1' ? 'loss' : 'draw',
    },
    {
      id: game.black_player_id,
      outcome:
        game.result === '0-1' ? 'win' : game.result === '1-0' ? 'loss' : 'draw',
    },
  ];

  const col = profilesCol();
  for (const item of updates) {
    if (!item.id) continue;
    if (col) {
      const inc =
        item.outcome === 'win'
          ? { wins: 1 }
          : item.outcome === 'loss'
            ? { losses: 1 }
            : { draws: 1 };
      await col.updateOne(
        { id: item.id },
        {
          $inc: inc,
          $setOnInsert: {
            id: item.id,
            username: item.id.slice(0, 8),
            avatar_url: null,
            created_at: new Date().toISOString(),
          },
        },
        { upsert: true },
      );
    } else {
      const profile = memoryProfiles.get(item.id) ?? {
        id: item.id,
        username: item.id.slice(0, 8),
        avatar_url: null,
        wins: 0,
        losses: 0,
        draws: 0,
        created_at: new Date().toISOString(),
      };
      if (item.outcome === 'win') profile.wins++;
      else if (item.outcome === 'loss') profile.losses++;
      else profile.draws++;
      memoryProfiles.set(item.id, profile);
    }
  }
}

export async function listGames(
  userId?: string,
  limit = 20,
  offset = 0,
): Promise<SavedGameRecord[]> {
  const col = gamesCol();
  if (col) {
    const filter = userId
      ? { $or: [{ white_player_id: userId }, { black_player_id: userId }] }
      : {};
    return col
      .find(filter, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .skip(offset)
      .limit(limit)
      .toArray();
  }

  const filtered = userId
    ? memoryGames.filter(
        (g) => g.white_player_id === userId || g.black_player_id === userId,
      )
    : memoryGames;
  return filtered.slice(offset, offset + limit);
}

export async function getGameById(id: string): Promise<SavedGameRecord | null> {
  const col = gamesCol();
  if (col) {
    return col.findOne({ id }, { projection: { _id: 0 } });
  }
  return memoryGames.find((g) => g.id === id) ?? null;
}

export async function getOrCreateProfile(
  id: string,
  username?: string,
): Promise<ProfileRecord> {
  const col = profilesCol();
  if (col) {
    const existing = await col.findOne({ id }, { projection: { _id: 0 } });
    if (existing) return existing;

    const created: ProfileRecord = {
      id,
      username: username ?? `Player_${id.slice(0, 6)}`,
      avatar_url: null,
      wins: 0,
      losses: 0,
      draws: 0,
      created_at: new Date().toISOString(),
    };
    await col.insertOne({ ...created });
    return created;
  }

  const existing = memoryProfiles.get(id);
  if (existing) return existing;
  const created: ProfileRecord = {
    id,
    username: username ?? `Player_${id.slice(0, 6)}`,
    avatar_url: null,
    wins: 0,
    losses: 0,
    draws: 0,
    created_at: new Date().toISOString(),
  };
  memoryProfiles.set(id, created);
  return created;
}

export async function getUserRating(
  userId: string,
  category: RatingCategory,
  username = 'Player',
): Promise<UserRatingDoc> {
  const key = `${userId}:${category}`;
  if (db) {
    const col = db.collection<UserRatingDoc>('user_ratings');
    const found = await col.findOne({ user_id: userId, category }, { projection: { _id: 0 } });
    if (found) return found;
    const created: UserRatingDoc = {
      user_id: userId,
      username,
      category,
      ...DEFAULT_GLICKO,
      updated_at: new Date().toISOString(),
    };
    await col.insertOne({ ...created });
    return created;
  }
  const existing = memoryRatings.get(key);
  if (existing) return existing;
  const created: UserRatingDoc = {
    user_id: userId,
    username,
    category,
    ...DEFAULT_GLICKO,
    updated_at: new Date().toISOString(),
  };
  memoryRatings.set(key, created);
  return created;
}

export async function saveUserRating(
  userId: string,
  username: string,
  category: RatingCategory,
  tuple: GlickoTuple,
): Promise<UserRatingDoc> {
  const now = new Date().toISOString();
  const doc: UserRatingDoc = {
    user_id: userId,
    username,
    category,
    ...tuple,
    updated_at: now,
  };
  const hist: RatingHistoryDoc = {
    user_id: userId,
    category,
    rating: tuple.rating,
    recorded_at: now,
  };

  if (db) {
    await db
      .collection<UserRatingDoc>('user_ratings')
      .updateOne({ user_id: userId, category }, { $set: doc }, { upsert: true });
    await db.collection<RatingHistoryDoc>('rating_history').insertOne({ ...hist });
    return doc;
  }

  memoryRatings.set(`${userId}:${category}`, doc);
  memoryRatingHistory.push(hist);
  return doc;
}

export async function getAllUserRatings(userId: string): Promise<UserRatingDoc[]> {
  if (db) {
    return db
      .collection<UserRatingDoc>('user_ratings')
      .find({ user_id: userId }, { projection: { _id: 0 } })
      .toArray();
  }
  const out: UserRatingDoc[] = [];
  for (const doc of memoryRatings.values()) {
    if (doc.user_id === userId) out.push(doc);
  }
  return out;
}

export async function getLeaderboard(
  category: RatingCategory,
  limit = 100,
): Promise<UserRatingDoc[]> {
  if (db) {
    return db
      .collection<UserRatingDoc>('user_ratings')
      .find({ category }, { projection: { _id: 0 } })
      .sort({ rating: -1 })
      .limit(limit)
      .toArray();
  }
  return Array.from(memoryRatings.values())
    .filter((r) => r.category === category)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, limit);
}

export async function getRatingHistory(
  userId: string,
  category?: RatingCategory,
): Promise<RatingHistoryDoc[]> {
  if (db) {
    const filter = category ? { user_id: userId, category } : { user_id: userId };
    return db
      .collection<RatingHistoryDoc>('rating_history')
      .find(filter, { projection: { _id: 0 } })
      .sort({ recorded_at: 1 })
      .limit(100)
      .toArray();
  }
  return memoryRatingHistory
    .filter((h) => h.user_id === userId && (!category || h.category === category))
    .slice(-100);
}

export async function recordFairPlayFlag(flag: FairPlayFlagInput): Promise<void> {
  const doc = {
    ...flag,
    id: randomUUID(),
    created_at: new Date().toISOString(),
  };
  if (db) {
    await db.collection('fair_play_flags').insertOne({ ...doc });
    return;
  }
  memoryFlags.push(doc);
}

export async function getPuzzleStreak(userId: string): Promise<PuzzleStreakDoc> {
  if (db) {
    const found = await db
      .collection<PuzzleStreakDoc>('puzzle_streaks')
      .findOne({ user_id: userId }, { projection: { _id: 0 } });
    if (found) return found;
  }
  return (
    memoryStreaks.get(userId) ?? {
      user_id: userId,
      streak: 0,
      best_streak: 0,
      last_solved_date: null,
    }
  );
}

export async function updatePuzzleStreak(
  userId: string,
  solved: boolean,
): Promise<PuzzleStreakDoc> {
  const current = await getPuzzleStreak(userId);
  const today = new Date().toISOString().slice(0, 10);
  let nextStreak = current.streak;
  if (solved) {
    nextStreak = current.last_solved_date === today ? Math.max(1, current.streak) : current.streak + 1;
  } else {
    nextStreak = 0;
  }
  const next: PuzzleStreakDoc = {
    user_id: userId,
    streak: nextStreak,
    best_streak: Math.max(current.best_streak, nextStreak),
    last_solved_date: solved ? today : current.last_solved_date,
  };
  if (db) {
    await db
      .collection<PuzzleStreakDoc>('puzzle_streaks')
      .updateOne({ user_id: userId }, { $set: next }, { upsert: true });
    return next;
  }
  memoryStreaks.set(userId, next);
  return next;
}
