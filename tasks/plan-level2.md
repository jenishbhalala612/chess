# Implementation Plan: Chess Platform — Level 2

1. **Dependencies:** Install `socket.io-client`, `stockfish`, `@supabase/supabase-js` in root; initialize `server/` with `express`, `socket.io`, `cors`, `chess.js`, `@supabase/supabase-js`, `tsx`, `@types/express`, `@types/cors`.
2. **Database Schema:** Create `supabase/schema.sql` with `profiles` and `games` tables + RLS policies.
3. **Authoritative Backend (`server/`):**
   - Implement `server/src/roomManager.ts` (room codes, side assignment, authoritative `make_move`, clocks, abort, resign, draw, rematch, 60s disconnect grace timer, chat rate limit).
   - Implement `server/src/storage.ts` and `server/src/index.ts` (`/health`, `/api/games`, `/api/profile`, Socket.IO handlers).
   - Write `tests/serverRoomManager.test.ts` covering legal/illegal moves, out-of-turn rejection, clocks, disconnect/reconnect, abandonment, rematch, and chat limits.
4. **Frontend Adapters & Stockfish Worker:**
   - Define unified `ChessController` in `src/types/chess.ts`.
   - Implement `src/workers/stockfishWorker.ts` + `src/hooks/useBotChessGame.ts` (5 difficulty levels, 300–500ms delay, "Thinking..." state, auto-save completed bot game).
   - Implement `src/hooks/useOnlineChessGame.ts` (Socket.IO client, cold-start "Waking up game server..." after 2s, reconnect token/sessionId, chat, draw offer, abort, rematch).
5. **UI Views & Auth:**
   - `src/context/AuthContext.tsx` (Guest `Guest_XXXX` + Supabase Email/Google/GitHub + local fallback).
   - `src/components/ModeHub.tsx`, `BotSetupModal.tsx`, `OnlineLobby.tsx`, `OnlineChat.tsx`, `AuthModal.tsx`, `ProfilePage.tsx`, `ReplayViewer.tsx`.
   - Wire routing/views cleanly in `src/App.tsx` (preserving `/play/:roomId` deep link!).
6. **Verification & Live Browser QA:**
   - Run full `npm test` and `npm run build`.
   - Start both `npm run dev:server` and `npm run dev`, test in Chrome via `browser` subagent: Mode Hub, Bot mode, Online 2-tab multiplayer (create room, join via `/play/:code`, legal/illegal moves, chat, resign/rematch), Profile & Replay Viewer, and mobile layout.
