# Spec: Chess Platform (Level 3 — Competitive Platform & Variants) — V3

## Objective
Upgrade the Level 2 multiplayer chess platform into a full competitive platform with:
1. **Ranked Matchmaking & Glicko-2 Ratings:** Bullet (`1+0`, `1+1`, `2+1`), Blitz (`3+0`, `3+2`, `5+0`, `5+3`), and Rapid (`10+0`, `10+5`, `15+10`) queues with expanding `±50`..`±300` rating windows, Glicko-2 tuples (`1200`, `rd=350`, `vol=0.06`), global leaderboards, and profile rating history.
2. **Client-Side Game Review:** Stockfish Web Worker analyzing every ply of any saved PGN with live evaluation bar, clickable evaluation graph, move classification (`Best`, `Good`, `Inaccuracy`, `Mistake`, `Blunder`), best-move arrow, and `0–100%` accuracy scores.
3. **Tactical Puzzles:** Curated Lichess-style tactical puzzles (`Fork`, `Pin`, `Skewer`, `Back-Rank Mate`, `Mate in 2`) matched by puzzle rating, auto-playing opponent replies, updating Glicko-2 puzzle rating & daily streaks.
4. **Competitive Polish:** Live Spectator Mode (`/watch/:roomId` + Live Games directory), Premoves (red highlight + auto-emit on `move_applied`), ping-based Lag Compensation (up to `300ms` refund per move), and server-side Anti-Cheat heuristics (`moveTimeMs`, tab-blur telemetry, accuracy flags).
5. **Advanced Variants:**
   - **Fog of War (Dark Chess):** Server-side visibility masking (hidden opponent pieces never sent to clients during play), king-capture win condition, and "Fog Lifted" post-game replay.
   - **4-Player Chess:** Shared `14×14` cross-board TypeScript engine (`fourPlayerEngine.ts`, 160 playable squares) supporting FFA scoring and 2v2 Teams, 4-way pawn promotion, elimination handling, and 4 synchronized clocks.

## Persistence
- Primary database: **MongoDB** (`games`, `profiles`, `user_ratings`, `puzzles`, `fair_play_flags`, `rating_history` collections) with graceful in-memory fallback when `MONGODB_URI` is unset.
- Matchmaking & Leaderboards: Atomic queue/sorted-set logic with optional Redis (`REDIS_URL`) and in-memory fallback.
