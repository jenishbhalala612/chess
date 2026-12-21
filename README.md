# Chess Platform

A full-stack competitive chess web application featuring **Local 1v1**, **Stockfish AI Bots**, **Online Multiplayer**, **Ranked Glicko-2 Matchmaking**, **Tactical Puzzles**, **Client-Side Game Review**, **Live Spectator Mode**, **Fog of War**, and **4-Player Chess**.

---

## Features

- **Local 1v1 (Pass & Play):** Full FIDE rules (`chess.js`), castling, en passant, file-anchored pawn promotion, 8 time control presets (`Untimed`, `1+0`, `2+1`, `3+0`, `5+0`, `5+3`, `10+0`, `15+10`), undo, resign, draw offer, flip/auto-flip, Web Audio API sound effects, FEN/PGN export, and `localStorage` auto-save.
- **Play vs. Computer:** Client-side `stockfish.js` + `stockfish.wasm` running in a Web Worker across 5 difficulty levels.
- **Play a Friend Online:** Private 6-character room codes (`/play/:roomId`), authoritative server-side move validation & clocks, 60-second disconnect grace timer, premoves, ping-based lag compensation, room chat, and 1-click rematch.
- **Ranked Matchmaking & Leaderboards:** Automated Bullet, Blitz, and Rapid queues with expanding rating windows (`±50` to `±300`), Glicko-2 ratings, and top-100 leaderboards.
- **Tactical Puzzles & Game Review:** Theme-filtered puzzles with Glicko-2 puzzle ratings and daily streaks, plus client-side Stockfish Game Review (evaluation bar, clickable evaluation graph, move classifications, best-move arrow, and accuracy %).
- **Live Spectator Mode:** Read-only `/watch/:roomId` rooms and a Live Games directory.
- **Advanced Variants:**
  - **Fog of War (Dark Chess):** Server-side per-player visibility masking and post-game "Fog Lifted" replay.
  - **4-Player Chess:** Custom `14×14` cross-shaped board (`160` playable squares) supporting Free-For-All (FFA) and 2v2 Teams.
- **Tactile Editorial Modernism UI:** Clubhouse Dark (default) and Editorial Light themes, `Newsreader` / `Plus Jakarta Sans` / `JetBrains Mono` typography, and 4 curated board themes.

---

## Project Structure

```text
client/         # React 19 + TypeScript + Vite + Tailwind CSS v4 frontend
server/         # Node.js + Express + Socket.IO authoritative backend & MongoDB storage
shared/         # Shared TypeScript engines (Fog of War & 4-Player Chess)
tests/          # Vitest unit, engine, server, and UI tests
spec/           # Feature specifications
tasks/          # Implementation plans and checklists
```

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env` and set your MongoDB connection string (falls back to in-memory storage if `MONGODB_URI` is unset):

```env
PORT=3001
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=your_mongodb_connection_string
MONGODB_DB_NAME=chess_platform
VITE_SERVER_URL=http://localhost:3001
```

### 3. Run Locally
Start the backend server and frontend dev server in separate terminals:

```bash
npm run dev:server   # Starts Express + Socket.IO on http://localhost:3001
npm run dev          # Starts Vite frontend on http://localhost:5173
```

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite frontend dev server |
| `npm run dev:server` | Start backend Express + Socket.IO server |
| `npm test` | Run Vitest test suite |
| `npm run lint` | Typecheck both `client/` and `server/` |
| `npm run build` | Typecheck and build production bundle to `dist/` |
