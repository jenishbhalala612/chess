# Product Requirements Document (PRD): Chess Platform — Level 3 (Competitive Platform & Advanced Variants)

**Version:** 3.0  
**Target Release:** Level 3 (Extreme — Full Competitive Platform + Variants)  
**Prerequisite:** Level 1 (Local 1v1) & Level 2 (Online Multiplayer, Bots, Auth, DB) completed  
**Budget Constraint:** $0 (100% Free & Open-Source Stack / Permanent Free Tiers)

---

## 1. Product Overview & Objective

Transform the Level 2 multiplayer chess app into a full-scale competitive platform comparable to Chess.com and Lichess. Level 3 introduces automated rating-based matchmaking across **Bullet, Blitz, and Rapid** time controls, **Glicko-2** ratings and leaderboards, client-side **Stockfish Game Review**, **Tactical Puzzles**, **Live Spectator Mode**, **Premoves & Lag Compensation**, **Anti-Cheat Heuristics**, and two advanced chess variants: **Fog of War (Dark Chess)** and **4-Player Chess**—all engineered to run at **$0/month**.

---

## 2. Scope Definition (Level 3)

| Feature Area | In Scope (Level 3 — Build Now) |
| :--- | :--- |
| **Matchmaking & Ratings** | Automated queues for Bullet, Blitz, Rapid; Glicko-2 rating system; global leaderboards; rating history graphs |
| **Analysis & Learning** | Client-side Stockfish Game Review (eval bar, accuracy %, blunder classification); Tactical Puzzles with puzzle rating & daily streaks |
| **Competitive Polish** | Live Spectator Mode (read-only WebSocket rooms); Premoves (client queue); basic ping-based lag compensation |
| **Fair Play** | Server-side anti-cheat heuristics (engine correlation flags, move-time variance, tab-blur telemetry) |
| **Advanced Variants** | **Fog of War (Dark Chess)** with server-side visibility masking; **4-Player Chess** (14×14 cross board, custom engine, FFA & 2v2 Teams) |

---

## 3. Functional Requirements

### 3.1 Ranked Matchmaking & Time Control Queues
* **Time Control Categories:**
  * **Bullet:** `1+0`, `1+1`, `2+1`
  * **Blitz:** `3+0`, `3+2`, `5+0`, `5+3`
  * **Rapid:** `10+0`, `10+5`, `15+10`
* **Queue Mechanics:**
  * Players select a time control and click **Play Ranked** to enter a Redis-backed matchmaking queue.
  * Initial pairing window: **±50 rating points**. Every 5 seconds spent waiting, widen the window by ±50 (up to ±300).
  * Use atomic Redis operations (Lua script or `MULTI/EXEC`) so two players are never double-matched.
  * Once matched, create a room, assign colors (balancing recent White/Black history), and emit `match_found` to both players.

### 3.2 Glicko-2 Rating System & Leaderboards
* **Separate Ratings:** Maintain independent Glicko-2 tuples (`rating`, `rd` [Rating Deviation], `volatility`) per user for **Bullet**, **Blitz**, **Rapid**, **Puzzles**, **Fog of War**, and **4-Player**.
* **Default Starting Rating:** `1200` (with high initial RD of `350` so new players calibrate rapidly).
* **Leaderboards:** Display top 100 players per category (cached in Redis Sorted Sets), plus a user's percentile rank and interactive rating history chart on their profile.

### 3.3 Post-Game Analysis ("Game Review")
* **Zero-Cost Client-Side Engine:** Run `stockfish.wasm` in a browser Web Worker to evaluate every ply of any saved PGN without consuming backend CPU.
* **UI Features:**
  * **Live Evaluation Bar:** Vertical bar showing centipawn advantage (e.g., `+2.4`) or forced mate (`M3`).
  * **Evaluation Graph:** Clickable area chart plotting advantage across the entire game.
  * **Move Classification:** Compare played move vs. engine's top move to tag moves as **Best**, **Good**, **Inaccuracy**, **Mistake**, or **Blunder**, and render best-move arrows on the board.
  * **Accuracy Score:** Calculate a `0–100%` accuracy percentage for both White and Black.

### 3.4 Tactical Puzzles
* **Dataset:** Import a curated subset (e.g., 25,000–50,000 puzzles) from the public-domain **Lichess Open Puzzle Database** into PostgreSQL, indexed by rating and tactical theme (*Fork, Pin, Skewer, Back-Rank Mate, Mate in 2*).
* **Gameplay:**
  * Serve puzzles matched to the user's current **Puzzle Rating**.
  * Validate player moves against the puzzle's solution sequence; auto-play opponent responses.
  * Update puzzle rating via Glicko-2 on pass/fail, track daily streaks, and allow filtering by theme.

### 3.5 Live Spectator Mode
* Any active ranked or variant game can be viewed via `/watch/:roomId` or from a **Live Games** directory (sorted by highest average rating).
* Spectators join a read-only Socket.IO channel (`spectate_room`) that receives `move_applied` and clock updates without the ability to emit moves or interfere with player chat.

### 3.6 Competitive Polish (Premoves & Lag Compensation)
* **Premoves:** Allow players to drag/click a move during the opponent's turn, highlighting the queued squares in red. The instant `move_applied` arrives from the server, automatically emit the queued move (if still legal).
* **Lag Compensation:** Measure client-server ping via periodic heartbeats and refund up to a capped threshold (e.g., `max 300ms` per move) so high-latency players aren't unfairly flagged in Bullet.

### 3.7 Basic Anti-Cheat Heuristics
* **Telemetry Collection:** Record per-move timestamps (`moveTimeMs`) and optional client-side window focus/blur events during ranked games.
* **Automated Flagging (Async):** Flag accounts for review if they exhibit multiple anomalies:
  * Consistently matching top-1 Stockfish moves (>95% accuracy) across complex middlegames.
  * Unnaturally uniform move times (e.g., low standard deviation across both obvious recaptures and complex tactics).
  * Repeated tab-switching immediately preceding critical moves.

---

## 4. Advanced Chess Variants

### 4.1 Fog of War (Dark Chess)
* **Rules:**
  * Players can only see their own pieces and the squares those pieces can legally move to (plus pawns' diagonal capture squares if occupied).
  * There is **no check or checkmate**—a King may move into danger, and the game ends only when a **King is physically captured** (or by timeout/resignation).
* **Server-Side Security (CRITICAL):**
  * Never send the full FEN to clients during an active Fog of War game.
  * On every move, the server computes a **per-player visibility mask** (64-bit bitboard or array of visible squares) and emits a sanitized board payload containing *only* visible squares and pieces.
* **UI & Replay:**
  * Render a dark fog overlay over all non-visible squares.
  * Once the game ends, unlock a **"Fog Lifted" full-board replay** using the complete server-side move log.

### 4.2 4-Player Chess (Extreme Variant)
* **Board & Layout:**
  * Custom **14×14 CSS Grid board** with the four 3×3 corners removed (160 playable squares).
  * Four players seated clockwise: **Red (Bottom) → Blue (Left) → Yellow (Top) → Green (Right)**.
* **Custom Rules Engine (TypeScript):**
  * Because `chess.js` and `react-chessboard` only support 8×8 2-player chess, build a dedicated, shared TypeScript engine (`fourPlayerEngine.ts`) used by both client and server.
  * Support 4-way pawn movement/promotion (pawns promote on the 8th rank relative to their starting side), 4-player turn rotation, and automatic skipping of eliminated/resigned players (whose pieces turn gray/dead).
* **Sub-Modes:**
  * **Free-For-All (FFA):** Points awarded for captures (`P=1, N=3, B=5, R=5, Q=9`) and checkmates (`+20`). Highest score or last player standing wins.
  * **Teams (2v2):** Red & Yellow vs. Blue & Green; first checkmate of either opponent wins for the team.
* **Lobby & Clocks:**
  * 4-player matchmaking lobby (starts once 4 players join) and 4 synchronized server clocks.

---

## 5. Zero-Cost Tech Stack Additions (On Top of Level 2)

| Layer | Recommended Choice | Free Tier / License | Purpose |
| :--- | :--- | :--- | :--- |
| **In-Memory Store & Queues** | **Upstash Redis** | $0 / month (Free Tier) | Matchmaking sorted sets, active game state, leaderboard caching |
| **Rating Math** | **`glicko2`** (npm) | Free (MIT) | Glicko-2 rating, deviation, and volatility calculations |
| **Analysis Engine** | **`stockfish.wasm`** | Free (GPLv3) | Client-side Game Review in Web Workers (zero server CPU) |
| **Puzzle Dataset** | **Lichess Open Puzzle DB** | Free (CC0 Public Domain) | 25k–50k curated tactical puzzles stored in Supabase |
| **Scheduled Jobs** | **Supabase `pg_cron`** / **GitHub Actions** | $0 / month | Daily puzzle rotation, stale room cleanup, leaderboard snapshots |
| **Variant Engine** | **Custom TypeScript Module** | Free (In-Repo) | Powers Fog of War visibility masks and 4-Player 14×14 rules |

---

## 6. System Architecture Extensions

### 6.1 Redis Data Structures (Upstash)
* **Matchmaking Queues:** `ZADD queue:blitz:3+0 <rating> <userId>`
* **Active Games:** `HSET game:<roomId> fen <fen> clocks <json> variant <type>` (TTL: 2 hours)
* **Leaderboards:** `ZADD leaderboard:blitz <rating> <userId>`

### 6.2 Additional Database Tables (Supabase PostgreSQL)
```sql
-- Per-category Glicko-2 ratings
CREATE TABLE user_ratings (
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,             -- 'bullet' | 'blitz' | 'rapid' | 'puzzle' | 'fog' | '4player'
  rating FLOAT DEFAULT 1200,
  rd FLOAT DEFAULT 350,
  volatility FLOAT DEFAULT 0.06,
  games_played INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, category)
);

-- Curated tactical puzzles from Lichess CC0 DB
CREATE TABLE puzzles (
  id TEXT PRIMARY KEY,
  fen TEXT NOT NULL,
  moves TEXT NOT NULL,                -- Space-separated UCI solution moves
  rating INT NOT NULL,
  themes TEXT[] NOT NULL
);

-- Anti-cheat review flags
CREATE TABLE fair_play_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  game_id UUID REFERENCES games(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,               -- 'high_accuracy' | 'uniform_timing' | 'excessive_blur'
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 7. Acceptance Criteria (Definition of Done for Level 3)

- [ ] Two logged-in players can queue for **Bullet, Blitz, or Rapid**, get matched automatically via Redis, and see their **Glicko-2** ratings update on the leaderboard after the game.
- [ ] Any completed game can be opened in **Game Review**, displaying a live Stockfish evaluation bar, move classifications, and player accuracy % with zero backend CPU usage.
- [ ] Players can solve rating-matched **Tactical Puzzles** and see their puzzle rating and daily streak update.
- [ ] Spectators can watch live ranked games in real time via `/watch/:roomId` without affecting the players.
- [ ] **Fog of War** hides all non-visible opponent pieces on the *server* before sending payloads (verified via browser Network/DevTools inspection) and reveals the full board upon game completion.
- [ ] **4-Player Chess** supports a complete 4-player match on a 14×14 cross-shaped board with accurate turn rotation, elimination handling, and synchronized clocks.
- [ ] Entire platform (Frontend, Backend, Redis, PostgreSQL, Auth) operates at **$0/month total cost**.