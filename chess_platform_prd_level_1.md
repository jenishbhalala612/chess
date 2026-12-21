# Product Requirements Document (PRD): Chess Platform — Level 1 (Local 1v1 MVP)

**Version:** 1.0  
**Target Release:** Level 1 (Basic — Pass & Play)  
**Budget Constraint:** $0 (100% Free & Open-Source Stack)

---

## 1. Product Overview & Objective

Build a fast, responsive, zero-cost web-based chess application that allows two players to play a complete, rule-accurate game of chess on the same device (desktop, tablet, or mobile).

While Level 1 runs entirely in the browser with no backend or database, its internal architecture must cleanly decouple **UI rendering** from **game state management** so online multiplayer (Level 2) and matchmaking/analysis (Level 3) can be added later without rewriting the frontend.

---

## 2. Roadmap Context

| Level | Scope | Key Milestones |
| :--- | :--- | :--- |
| **Level 1: Basic (This PRD)** | 1v1 Local (Same Device) | Frontend-only pass-and-play, full FIDE rules, timers, move history, undo/reset, audio, `localStorage` auto-save. |
| **Level 2: Intermediate** | Online Multiplayer & Bots | Backend + WebSockets (room codes), Stockfish AI bot mode, user accounts, saved game history. |
| **Level 3: Extreme** | Full Chess.com Scale | Rating-based matchmaking (Redis + Glicko-2), server-authoritative clocks, post-game analysis, puzzles, spectator mode, anti-cheat. |

---

## 3. Scope Definition (Level 1)

| In Scope (Build Now) | Out of Scope (Deferred to Level 2 & 3) |
| :--- | :--- |
| 1v1 local gameplay (White vs. Black on one screen) | User accounts, login, or authentication |
| Full FIDE chess rules & endgame detection | Online multiplayer / WebSockets / room codes |
| Drag-and-drop + click-to-move interactions | AI opponents (Stockfish bot) |
| Local chess clocks with presets & increments | Server-side database or cloud game history |
| Move history (SAN), captured pieces, material score | Elo / Glicko-2 ratings & leaderboards |
| Undo, Reset, Resign, Draw offer, Flip Board, Auto-Flip | Post-game engine analysis, puzzles, chat |
| Browser `localStorage` auto-save & audio effects | Anti-cheat systems & spectator mode |

---

## 4. Functional Requirements

### 4.1 Core Chess Engine & Rules
* **Move Validation:** Reject all illegal moves, including moving into check, ignoring check, or moving pinned pieces.
* **Special Moves:**
  * **Castling:** Support kingside (`O-O`) and queenside (`O-O-O`) only when legal (neither piece moved, path clear, king not in/passing through check).
  * **En Passant:** Support legal en passant captures and immediately remove the captured pawn.
  * **Pawn Promotion:** When a pawn reaches the 8th (White) or 1st (Black) rank, display a modal allowing the player to choose **Queen, Rook, Bishop, or Knight** before finalizing the move.
* **Endgame Detection:** Automatically halt the game, stop the clocks, and display a Game Over modal for:
  * **Checkmate** (Winner declared)
  * **Stalemate** (Draw)
  * **Threefold Repetition** (Draw)
  * **Insufficient Material** (Draw — e.g., King vs. King + Knight)
  * **50-Move Rule** (Draw)
  * **Timeout** (Winner declared, or Draw if opponent has insufficient mating material)
  * **Resignation / Mutual Draw Agreement**

### 4.2 Board Interaction & Visual Feedback
* **Dual Input Modes:** Support both **drag-and-drop** and **click-to-select / click-to-move** (essential for mobile and touch devices).
* **Move Highlights:**
  * Highlight the **last move** (origin and destination squares).
  * When a piece is selected, display subtle dots on empty legal destination squares and rings on capturable opponent pieces.
  * Highlight the **King's square in red** whenever the King is in check.
* **Board Orientation:**
  * **Manual Flip Button:** Instantly rotate the board 180°.
  * **Auto-Flip Toggle (Optional):** When enabled, automatically rotates the board after every move so the active player always plays from the bottom.

### 4.3 Chess Clock (Timer)
* **Time Control Presets:** Provide a pre-game selector for:
  * **Untimed** (No timer)
  * **Bullet:** `1+0`, `2+1`
  * **Blitz:** `3+0`, `5+0`, `5+3`
  * **Rapid:** `10+0`, `15+10`
* **Behavior:**
  * Clocks start only after White makes the first move.
  * Active player's clock counts down in `MM:SS` format (switching to `SS.d` tenths of a second when under 20 seconds).
  * On move completion, add any configured increment (e.g., `+3s`) and switch the active timer.
  * Support a **Pause / Resume** button for casual local play.

### 4.4 Game Info & Controls Panel
* **Player Banners:** Display Player 1 (White) and Player 2 (Black) labels, active turn indicator, captured piece icons, and net material advantage (e.g., `+3` using standard values: `P=1, N=3, B=3, R=5, Q=9`).
* **Move History List:** Scrollable two-column table displaying moves in Standard Algebraic Notation (e.g., `1. e4 e5`).
* **Action Controls:**
  * **Undo Move:** Reverts the last half-move (ply) and restores captured pieces.
  * **New Game / Reset:** Opens a confirmation prompt if a game is in progress.
  * **Offer Draw / Resign:** Ends the game immediately with the appropriate result banner.
  * **Export PGN / Copy FEN:** One-click copy buttons so players can paste their game into external analysis tools.

### 4.5 Audio & Persistence
* **Sound Effects:** Distinct, lightweight audio cues (with a global **Mute/Unmute** toggle) for: Move, Capture, Check, Castle, Promote, and Game Over.
* **Auto-Save:** Persist the current game's `FEN`, `PGN` move history, clock state, and settings in `localStorage` after every move so refreshing the browser resumes the match seamlessly.

---

## 5. Non-Functional Requirements

* **Responsiveness:** Must fit cleanly on a single viewport without awkward scrolling on desktop (board left, controls/history right) and stack vertically on mobile (top clock → board → bottom clock → controls).
* **Performance:** Move validation and UI re-renders must complete in under 16ms (60fps smooth dragging).
* **Offline Capability:** Once loaded, the app must work with zero internet connection (ideal for local pass-and-play).
* **Zero Cost:** No paid APIs, no credit-card-gated services, no proprietary assets.

---

## 6. Zero-Cost Tech Stack & Free Resources

| Layer | Recommended Choice | Cost / License | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | **React + TypeScript (Vite)** | Free (MIT) | Fast dev server, strict typing, clean component structure |
| **Styling** | **Tailwind CSS** | Free (MIT) | Rapid responsive layout & dark/light board themes |
| **Chess Rules** | **`chess.js`** | Free (BSD-2) | Move generation, validation, FEN/PGN, endgame detection |
| **Board UI** | **`react-chessboard`** | Free (MIT) | Drag-and-drop board, custom square styling, promotion |
| **Icons** | **Lucide React** | Free (ISC) | Clean UI icons (undo, flip, sound, trophy, clock) |
| **Audio Assets** | **Lichess Open-Source Sounds** | Free (MIT/CC) | Crisp, familiar chess move/capture/check audio files |
| **Hosting** | **Cloudflare Pages / Vercel / GitHub Pages** | $0 / month | Free HTTPS, global CDN, automatic Git deploys |

---

## 7. Architecture & Data Model (Future-Proofed for Level 2)

Keep all chess logic inside a single controller hook (`useChessGame.ts`) so UI components never import `chess.js` directly.

### Core State Shape
```ts
type GameStatus =
  | 'playing'
  | 'checkmate'
  | 'stalemate'
  | 'draw_repetition'
  | 'draw_insufficient'
  | 'draw_50_move'
  | 'draw_agreement'
  | 'resigned'
  | 'timeout';

interface LocalGameState {
  fen: string;                     // Current board snapshot
  pgn: string;                     // Full move history
  turn: 'w' | 'b';                 // Active player
  status: GameStatus;
  winner: 'w' | 'b' | 'draw' | null;
  lastMove: { from: string; to: string } | null;
  orientation: 'white' | 'black';
  autoFlip: boolean;
  timeControl: { initialMs: number; incrementMs: number } | null;
  clocks: { w: number; b: number };
}
```

### Scaling Strategy
In Level 1, `makeMove(from, to, promotion)` mutates the local `chess.js` instance and updates React state. When upgrading to Level 2 (Online Multiplayer), swap the hook's internal implementation to emit a WebSocket event (`socket.emit('move', { from, to, promotion })`)—the board, clocks, move list, and modals remain unchanged.

---

## 8. Acceptance Criteria (Definition of Done)

- [ ] Two players can complete a full game from opening to checkmate on both desktop and mobile screens.
- [ ] Castling, En Passant, and Pawn Promotion all work without bugs or illegal state corruption.
- [ ] Refreshing the browser mid-game restores the exact board position, move history, and remaining clock times.
- [ ] Attempting an illegal move snaps the piece back without switching turns or deducting clock time.
- [ ] The app is deployed to a live public URL (e.g., Cloudflare Pages or Vercel) at **$0 total cost**.