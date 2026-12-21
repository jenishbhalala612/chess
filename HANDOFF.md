# Work History & Agent Handoff (`HANDOFF.md`)

**Project:** Chess Platform — Level 1 (Local 1v1 MVP)  
**Workspace:** `c:\Jenish\Chess`  
**PRD:** [chess_platform_prd_level_1.md](./chess_platform_prd_level_1.md)  
**Spec:** [SPEC.md](./SPEC.md)  
**Plan & Tasks:** [tasks/plan.md](./tasks/plan.md), [tasks/todo.md](./tasks/todo.md)

---

## 1. Current Status
**Levels 1, 2, and 3 are implemented, tested, and verified in live Chrome QA.**
- **Level 1:** Local 1v1 pass-and-play, FIDE rules, special moves, endgame detections, dual input, highlights, 8 time presets, pause/resume, undo, reset confirmation, 4 board themes, Web Audio API sound effects, FEN/PGN export, and `localStorage` auto-save.
- **Level 2:** Mode Hub, Authoritative Express + Socket.IO server (`server/`), Stockfish AI Bot (5 levels in Web Worker), Guest & Auth, Profile + Replay Viewer, and MongoDB persistence (`server/src/storage.ts`, with in-memory fallback).
- **Level 3:**
  - **Ranked Matchmaking & Glicko-2:** Bullet/Blitz/Rapid queues (`server/src/matchmaking.ts`), Glicko-2 ratings (`server/src/glicko2.ts`), Leaderboards (`LeaderboardPage.tsx`).
  - **Game Review (`GameReview.tsx`):** Client-side Stockfish Web Worker analysis, Eval Bar, clickable SVG Eval Graph, Best/Good/Inaccuracy/Mistake/Blunder tags, best-move arrow, Accuracy %.
  - **Tactical Puzzles (`PuzzlesView.tsx`, `server/src/puzzlesData.ts`):** Theme filter, rating-matched puzzles, Glicko-2 puzzle rating & daily streaks.
  - **Competitive Polish:** Live Spectator Mode (`SpectateView.tsx`, `/watch/:roomId`), Premoves (`ChessBoardPanel.tsx`, `useOnlineChessGame.ts`), ping-based Lag Compensation (up to 300ms), Anti-Cheat telemetry (`server/src/antiCheat.ts`).
  - **Advanced Variants:** Fog of War (`shared/fogOfWarEngine.ts`, `FogOfWarView.tsx`) with server-masked visibility & Fog Lifted replay; 4-Player Chess (`shared/fourPlayerEngine.ts`, `FourPlayerView.tsx`) 14×14 cross board (FFA & 2v2 Teams).
- **Not yet done:** Production hosting deployment. Note: `.env` `MONGODB_URI` currently triggers `ENOTFOUND _mongodb._tcp.6122005` (likely un-encoded `@` in password — URL-encode `@` as `%40` in `.env` for live MongoDB Atlas).

---

## 2. Workspace Skills Installed
Installed 48 skills in `.agents/skills/` from:
- `JuliusBrussee/caveman` (22 skills, including `caveman`, `caveman-review`, `caveman-commit`, `investigate-first`, `surgical-patch`, `verify-and-stop`)
- `addyosmani/agent-skills` (26 skills, including `spec-driven-development`, `planning-and-task-breakdown`, `test-driven-development`, `debugging-and-error-recovery`, `code-review-and-quality`)

---

## 3. Architecture & File Map
All `chess.js` logic, clock state, and `localStorage` persistence are encapsulated in `src/hooks/useChessGame.ts` so UI components never import `chess.js` directly (enabling Level 2 WebSocket swap inside the hook).

```text
client/
  index.html                      # Frontend HTML entry
  vite.config.ts                  # Vite config (outputs to ../dist)
  tsconfig.json                   # Frontend TypeScript config
  public/stockfish/               # Client-side Stockfish JS + WASM
  src/
    types/chess.ts                # Unified types
    lib/                          # timeControls, themes, sound, storage, supabase, api
    context/AuthContext.tsx       # Guest + Email/OAuth auth
    hooks/                        # useChessGame, useBotChessGame, useOnlineChessGame
    components/                   # ModeHub, ChessBoardPanel, BotView, OnlineView, ProfilePage, ReplayViewer, etc.
    App.tsx                       # App shell & routing
    main.tsx                      # React 19 entry point
server/
  tsconfig.json                   # Backend TypeScript config
  src/
    index.ts                      # Express + Socket.IO entry point
    roomManager.ts                # Authoritative room/clock/chat state machine
    storage.ts                    # MongoDB persistence (with in-memory fallback)
    types.ts                      # Server types
tests/
  setup.ts                        # @testing-library/jest-dom/vitest
  useChessGame.test.ts            # 15 Level 1 engine/clock tests
  App.test.tsx                    # 3 UI integration tests
  serverRoomManager.test.ts       # 3 authoritative room tests
  serverStorage.test.ts           # 1 storage test
```

---

## 4. Key Commands
```bash
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit & component tests (tests/**/*.test.{ts,tsx})
npm run lint     # TypeScript check (tsc -b --noEmit)
npm run build    # Typecheck + production Vite build to dist/
```

---

## 5. Issues Fixed During Build & Audit
1. **Stale closure in `resign`, `acceptDraw`, `setThemeId`, `toggleMute` (`src/hooks/useChessGame.ts`):** Switched to functional state updates and `loadSettings()` reads so batched updates never overwrite each other.
2. **Vitest scanning `.agents/skills/**/tests/*.mjs` (`vite.config.ts`):** Restricted `test.include` to `['tests/**/*.test.{ts,tsx}']`.
3. **`jsdom` `scrollIntoView` crash (`src/components/MoveHistory.tsx`):** Guarded with optional chaining `scrollIntoView?.(...)`.
4. **TypeScript CSS module error (`tsconfig.json`):** Added `"vite/client"` alongside `"vitest/globals"` in `compilerOptions.types`.
5. **Stale selection / promotion modal on Undo or Reset (`src/components/ChessBoardPanel.tsx`):** Added `useEffect` clearing `selectedSquare` and `pendingPromotion` on `fen` or `isPlaying` change, plus a Cancel button on the promotion modal.

---

## 6. How a New Agent Should Continue
1. Read `SPEC.md`, `HANDOFF.md`, and `chess_platform_prd_level_1.md`.
2. Run `npm test && npm run build` to confirm baseline health.
3. For **deployment**: configure `dist/` on Cloudflare Pages, Vercel, or GitHub Pages.
4. For **Level 2 (Online Multiplayer & Bots)**: keep UI components untouched; swap `useChessGame.ts` internals to sync moves/clocks over WebSockets or integrate Stockfish Web Worker.
