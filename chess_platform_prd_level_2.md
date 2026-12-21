# Product Requirements Document (PRD): Chess Platform — Level 2 (Online Multiplayer & Bots)

**Version:** 2.0  
**Target Release:** Level 2 (Intermediate — Online 1v1, AI Bots & Game History)  
**Prerequisite:** Level 1 (Local 1v1 MVP) completed  
**Budget Constraint:** $0 (100% Free & Open-Source Stack / Permanent Free Tiers)

---

## 1. Product Overview & Objective

Upgrade the Level 1 local chess application into an online multiplayer platform where players can challenge friends via shareable room links, play against an adjustable AI opponent (Stockfish), sign in to track their match history, and replay past games—all while maintaining a **$0 hosting and infrastructure cost**.

This release introduces a lightweight backend server as the **single source of truth** for online games, ensuring move legality and clock fairness cannot be manipulated from the browser.

---

## 2. Scope Definition (Level 2)

| In Scope (Build Now) | Out of Scope (Deferred to Level 3) |
| :--- | :--- |
| Online 1v1 via shareable room links & 6-character codes | Automated global matchmaking queues (Redis) |
| Server-authoritative move validation & real-time clocks | Elo / Glicko-2 rating system & leaderboards |
| Disconnect detection & 60-second reconnection grace period | Post-game engine analysis (blunder/accuracy reports) |
| Client-side Stockfish AI bot (`stockfish.wasm`) with 5 levels | Chess puzzles, tournaments, and spectator mode |
| Guest play + Registered accounts (Email / Google / GitHub) | Automated server-side anti-cheat heuristics |
| Saved game history (PGN) & interactive game replay viewer | Friend lists, clubs, and direct messaging |
| Room-scoped text chat (with mute) & 1-click Rematch | Premoves & advanced lag compensation |

---

## 3. Functional Requirements

### 3.1 Game Mode Hub (Home Screen)
* Provide a clean entry screen allowing players to choose between:
  1. **Local 1v1 (Pass & Play)** — Existing Level 1 mode.
  2. **Play vs. Computer (Bot)** — Offline/client-side Stockfish mode.
  3. **Play a Friend Online** — Create a private room or join via code/link.

### 3.2 Online Multiplayer (Play a Friend)
* **Room Creation:**
  * Host selects **Time Control** (Untimed, Bullet, Blitz, Rapid) and **Side Preference** (White, Black, or Random).
  * Server generates a unique 6-character room code (e.g., `K7X9P2`) and a shareable URL (`/play/K7X9P2`).
* **Joining & Game Start:**
  * When the second player opens the link or enters the code, the server assigns colors, initializes the game state, and broadcasts `game_start` to both clients.
* **Server-Authoritative Gameplay:**
  * Clients send move intents (`{ roomId, from, to, promotion }`).
  * The server validates the move using `chess.js`, verifies it is the sender's turn, calculates elapsed clock time, applies any increment, and broadcasts the updated FEN, move, and synced clocks to the room.
  * Illegal moves or out-of-turn requests are rejected with an error event and the client snaps the piece back.
* **Endgame & Rematch:**
  * Support online **Resign**, **Offer Draw** (with Accept/Decline prompt for opponent), and **Abort** (allowed before both players complete Move 1).
  * On game over, save the completed match to the database (if at least one player is logged in) and display a **Rematch** button that swaps colors automatically when both players accept.
* **Disconnect & Reconnect Handling:**
  * If a player's WebSocket disconnects mid-game, notify the opponent ("Opponent disconnected — waiting 60s...") and start a 60-second grace timer.
  * If the player reconnects within 60 seconds, send the full current state (`FEN`, `PGN`, remaining clocks) so they resume seamlessly.
  * If the timer expires, declare the disconnected player the loser by abandonment.
* **In-Game Chat:**
  * Lightweight, room-scoped text chat (not persisted to the database) with a character limit (200 chars), basic rate limiting, and a local **Mute Chat** toggle.

### 3.3 AI Bot Mode (vs. Computer)
* **Client-Side Engine:** Run **`stockfish.wasm`** inside a dedicated browser **Web Worker** so engine calculations never block UI rendering and cost **$0** in server CPU.
* **Configuration:** Allow players to pick their color (White, Black, Random) and choose from **5 Difficulty Levels** mapped to Stockfish UCI parameters:
  * **Beginner:** Skill Level `1`, Depth `2`
  * **Casual:** Skill Level `5`, Depth `5`
  * **Intermediate:** Skill Level `10`, Depth `8`
  * **Advanced:** Skill Level `15`, Depth `12`
  * **Master:** Skill Level `20`, Depth `15`
* **UX Polish:** Add a subtle 300–500ms minimum delay before displaying the bot's move so it feels natural rather than jarring, plus a "Thinking..." indicator.

### 3.4 User Accounts & Authentication
* **Guest Mode:** Users can play Local, Bot, and Online Friend games immediately without signing up (assigned a temporary session ID and display name like `Guest_4821`).
* **Registered Accounts:** Users can sign up or log in via **Email/Password**, **Google**, or **GitHub** OAuth.
* **Profile Page:** Displays username, avatar, join date, win/loss/draw totals, and a paginated list of past games.

### 3.5 Game History & Replay Viewer
* **Match List:** Shows opponent name, result (Win/Loss/Draw), termination reason (Checkmate, Timeout, Resignation), time control, and date.
* **Interactive Replay:** Clicking any saved game opens a read-only board where players can step through the match using **First, Previous, Next, Last** buttons (or keyboard arrow keys) and copy/export the PGN.

---

## 4. Non-Functional Requirements

* **Security & Authority:** The server must never trust client-submitted FENs, clock values, or game-over claims. All state transitions happen server-side.
* **Free-Tier Cold Start Handling:** Free backend hosts (like Render) spin down after 15 minutes of inactivity. The frontend must display a friendly *"Waking up game server..."* loading state if the initial WebSocket handshake takes more than 2 seconds.
* **Latency:** Move round-trip time under 150ms on standard broadband once connected.
* **Zero Cost:** Strictly stay within permanent free-tier limits for hosting, database storage, and authentication.

---

## 5. Zero-Cost Tech Stack Additions (On Top of Level 1)

| Layer | Recommended Choice | Free Tier / License | Purpose |
| :--- | :--- | :--- | :--- |
| **Backend Runtime** | **Node.js + TypeScript + Express** | Free (MIT) | REST API (game history, health check) + WebSocket host |
| **Real-Time Engine** | **Socket.IO** | Free (MIT) | Room management, auto-reconnection, bi-directional events |
| **Backend Hosting** | **Render (Free Web Service)** or **Koyeb** | $0 / month | Hosts the Node.js + Socket.IO server |
| **Database** | **Supabase (PostgreSQL)** | $0 / month (500MB) | Persistent storage for user profiles and completed games |
| **Authentication** | **Supabase Auth** | $0 / month (50k MAU) | Email + Google/GitHub OAuth with JWT verification |
| **Chess AI** | **`stockfish.wasm`** | Free (GPLv3) | Client-side chess engine running in a Web Worker |

---

## 6. System Architecture

### 6.1 Database Schema (PostgreSQL / Supabase)

```sql
-- User profiles linked to Supabase Auth
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  avatar_url TEXT,
  wins INT DEFAULT 0,
  losses INT DEFAULT 0,
  draws INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Completed online and bot games
CREATE TABLE games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  white_player_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  black_player_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  white_name TEXT NOT NULL,           -- Stores username, 'Guest', or 'Stockfish (Lvl 3)'
  black_name TEXT NOT NULL,
  mode TEXT NOT NULL,                 -- 'online_friend' | 'bot'
  time_control TEXT NOT NULL,         -- e.g., '5+0', '10+0', 'untimed'
  result TEXT NOT NULL,               -- '1-0' | '0-1' | '1/2-1/2'
  termination TEXT NOT NULL,          -- 'checkmate' | 'timeout' | 'resigned' | 'draw' | 'abandoned'
  pgn TEXT NOT NULL,
  final_fen TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 6.2 WebSocket Event Contract (Socket.IO)

**Client → Server Events**
* `create_room` — `{ timeControl, sidePreference, playerInfo }` → returns `{ roomId }`
* `join_room` — `{ roomId, playerInfo }`
* `make_move` — `{ roomId, from, to, promotion? }`
* `offer_draw` / `respond_draw` — `{ roomId, accept?: boolean }`
* `resign` — `{ roomId }`
* `request_rematch` — `{ roomId }`
* `send_chat` — `{ roomId, message }`

**Server → Client Events**
* `room_state` — Full sync payload (`fen`, `pgn`, `turn`, `clocks`, `players`, `status`) sent on join or reconnect.
* `move_applied` — `{ from, to, san, fen, turn, clocks, isCheck }`
* `move_rejected` — `{ reason, currentFen }`
* `game_over` — `{ result, termination, winner, finalFen, pgn }`
* `draw_offered` — `{ fromColor }`
* `opponent_disconnected` / `opponent_reconnected` — `{ graceSecondsRemaining }`
* `chat_message` — `{ sender, message, timestamp }`

### 6.3 Frontend Upgrade Strategy (Extending Level 1)
Keep the Level 1 board, clocks, move list, and audio components untouched. Refactor the game controller into a unified interface implemented by three adapters:
1. `useLocalChessGame()` — Level 1 local `chess.js` state.
2. `useBotChessGame()` — Local `chess.js` + `stockfish.wasm` Web Worker trigger on AI's turn.
3. `useOnlineChessGame(roomId)` — Socket.IO client subscribing to `room_state` and `move_applied`, emitting `make_move` on user interaction.

---

## 7. Acceptance Criteria (Definition of Done)

- [ ] Two players on different devices/networks can create a room, join via link, and play a full timed game to checkmate.
- [ ] Refreshing the browser during an online match automatically reconnects the player to the exact board position and clock time within the 60-second window.
- [ ] Modifying client state or attempting to send an illegal move via the browser console is rejected by the server.
- [ ] A player can complete a game against the Stockfish bot across all 5 difficulty levels with zero backend requests.
- [ ] Logged-in users can view their past online/bot games on their profile and step through every move in the Replay Viewer.
- [ ] Frontend, backend, database, and auth are all live in production at **$0/month total cost**.