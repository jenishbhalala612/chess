# Spec: Chess Platform (Level 2 — Online Multiplayer, Bots & History) — V2

## Objective
Extend the Level 1 local 1v1 chess app into an online multiplayer platform with:
1. **Game Mode Hub:** Choose Local 1v1, Play vs. Computer (Stockfish Bot), or Play a Friend Online.
2. **Authoritative Backend (`server/`):** Express + Socket.IO server owning room state, `chess.js` move validation, real-time clocks, 60-second disconnect grace timer, abort/resign/draw/rematch, and room-scoped chat.
3. **Client-Side Stockfish Bot:** Runs in a dedicated Web Worker with 5 difficulty levels (`Skill Level` 1/5/10/15/20, `Depth` 2/5/8/12/15) and 300–500ms natural delay.
4. **Accounts & Game History:** Guest play (`Guest_XXXX`) + Supabase Auth (Email/Password, Google, GitHub OAuth) with local fallback when Supabase env vars are unconfigured, plus Profile page and interactive Replay Viewer (First/Prev/Next/Last + arrow keys + PGN export).

## Architecture
- **Frontend (`src/`):**
  - `src/types/chess.ts`: Unified `ChessController` interface + online room/chat/saved-game/profile types.
  - `src/hooks/useChessGame.ts` (aliased/re-exported as `useLocalChessGame.ts`): Level 1 local adapter.
  - `src/hooks/useBotChessGame.ts`: Wraps local `chess.js` + `stockfish` Web Worker (`src/workers/stockfishWorker.ts`).
  - `src/hooks/useOnlineChessGame.ts`: Socket.IO client subscribing to `room_state`, `move_applied`, `move_rejected`, `game_over`, `draw_offered`, `opponent_disconnected`, `opponent_reconnected`, `chat_message`.
  - `src/lib/supabase.ts` & `src/lib/api.ts`: Supabase client (optional via `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`) + REST client for `/api/games` and `/api/profile` with localStorage fallback when offline/unconfigured.
  - `src/components/`: `ModeHub.tsx`, `BotSetupModal.tsx`, `OnlineLobby.tsx`, `OnlineChat.tsx`, `AuthModal.tsx`, `ProfilePage.tsx`, `ReplayViewer.tsx`, plus existing Level 1 `ChessBoardPanel.tsx`, `ClockBanner.tsx`, `ControlsPanel.tsx`, `MoveHistory.tsx`, `GameOverModal.tsx`.
- **Backend (`server/`):**
  - `server/src/index.ts`: Express + Socket.IO entry point (`PORT` env or `3001`), `/health`, `/api/games`, `/api/profile`.
  - `server/src/roomManager.ts`: Authoritative room store, `chess.js` validation, clock loop, 60s disconnect grace timer, abort/resign/draw/rematch, chat rate limiting (200 chars max).
  - `server/src/storage.ts`: MongoDB persistence (`games` and `profiles` collections via `MONGODB_URI`) with in-memory fallback when `MONGODB_URI` is absent.

## Commands
```bash
npm run dev          # Frontend Vite dev server (port 5173)
npm run dev:server   # Backend Express + Socket.IO server (port 3001)
npm test             # Run all frontend + backend Vitest tests
npm run build        # Typecheck + production Vite build + server tsc check
```
