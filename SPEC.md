# Spec: Chess Platform (Level 1 — Local 1v1 MVP) — V1

## Objective
Build a fast, responsive, zero-cost web-based chess application for two players on the same device (pass-and-play across desktop, tablet, and mobile). The app runs 100% client-side with full FIDE rules, local chess clocks, move history, audio cues, and `localStorage` auto-save, while decoupling UI components from chess logic via a single controller hook (`useChessGame.ts`) so Level 2 online multiplayer can swap the hook internals without rewriting UI components.

## Tech Stack
- **Framework:** React 19 + TypeScript (Vite)
- **Styling:** Tailwind CSS v4
- **Chess Rules:** `chess.js` (BSD-2)
- **Board UI:** `react-chessboard` (MIT)
- **Icons:** `lucide-react` (ISC)
- **Audio:** Web Audio API synthesized tones (zero external files, 100% offline, with global mute/unmute toggle)
- **Board Themes:** Multiple selectable board themes (Classic Green, Slate, Walnut, Ocean) persisted in `localStorage`
- **Testing:** Vitest + `@testing-library/react` + `jsdom`
- **Package Manager:** `npm` (Node.js v24.21.0, npm v11.19.0)

## Commands
```bash
# Development server
npm run dev

# Production build & typecheck
npm run build

# Unit and component tests
npm test

# Linting
npm run lint
```

## Project Structure
```text
src/
  hooks/
    useChessGame.ts       # Single controller hook owning chess.js, clocks, and localStorage
  components/
    ChessBoardPanel.tsx   # Board wrapper, highlights, drag-and-drop, click-to-move, promotion modal
    ClockBanner.tsx       # Player clock display, active indicator, captured pieces, material diff
    ControlsPanel.tsx     # Time control selector, Undo, Reset, Resign, Draw, Flip, Auto-Flip, Mute, PGN/FEN export
    MoveHistory.tsx       # Two-column SAN move list
    GameOverModal.tsx     # Endgame result banner + rematch/new game actions
  lib/
    sound.ts              # Lightweight audio playback with global mute support
    storage.ts            # localStorage serialization/deserialization for LocalGameState
    timeControls.ts       # Preset definitions (Untimed, 1+0, 2+1, 3+0, 5+0, 5+3, 10+0, 15+10)
  types/
    chess.ts              # GameStatus, LocalGameState, TimeControl, and move types
  App.tsx                 # Responsive layout (desktop side-by-side, mobile vertical stack)
  main.tsx                # Entry point
tests/
  useChessGame.test.ts    # FIDE rules, special moves, endgame detection, undo, clocks, localStorage
  App.test.tsx            # UI rendering, controls, promotion modal, responsive layout smoke tests
```

## Code Style
- Strict TypeScript (`strict: true`, no `any`).
- UI components never import `chess.js` directly; all board state and actions flow through `useChessGame.ts`.
- Small, single-purpose functions and components with early returns.

```ts
export type GameStatus =
  | 'playing'
  | 'checkmate'
  | 'stalemate'
  | 'draw_repetition'
  | 'draw_insufficient'
  | 'draw_50_move'
  | 'draw_agreement'
  | 'resigned'
  | 'timeout';

export interface LocalGameState {
  fen: string;
  pgn: string;
  turn: 'w' | 'b';
  status: GameStatus;
  winner: 'w' | 'b' | 'draw' | null;
  lastMove: { from: string; to: string } | null;
  orientation: 'white' | 'black';
  autoFlip: boolean;
  timeControl: { initialMs: number; incrementMs: number } | null;
  clocks: { w: number; b: number };
}
```

## Testing Strategy
- **Framework:** Vitest + React Testing Library (`jsdom`).
- **Engine & State (`tests/useChessGame.test.ts`):** Verify legal/illegal moves, castling (`O-O`, `O-O-O`), en passant, pawn promotion, checkmate, stalemate, threefold repetition, insufficient material, 50-move rule, timeout (including insufficient mating material draw), undo, resign, draw agreement, and `localStorage` save/restore.
- **UI (`tests/App.test.tsx`):** Verify board renders, time control selection works, action buttons trigger expected state changes, and game-over modal appears on endgame.
- **Verification Gate:** `npm test` and `npm run build` must both pass with zero errors before any task is marked complete.

## Boundaries
- **Always:** Keep `chess.js` encapsulated in `useChessGame.ts`; run `npm test` and `npm run build` before finishing; keep all assets local/offline-capable.
- **Ask first:** Adding new runtime dependencies beyond the PRD stack; changing `LocalGameState` public fields; deploying to an external hosting provider.
- **Never:** Add backend calls, auth, or paid APIs; skip or delete failing tests; mutate game state directly from UI components.

## Success Criteria
- Two players can play a complete game from opening to checkmate/draw on desktop (board left, controls right) and mobile (clock -> board -> clock -> controls) without awkward scrolling.
- Drag-and-drop and click-to-select/click-to-move both work; legal destination dots/rings, last-move highlight, and red check highlight render accurately.
- Castling, en passant, and pawn promotion modal (Q/R/B/N) work without illegal state corruption; illegal moves snap back without switching turns or deducting time.
- All 8 time control presets (`Untimed`, `1+0`, `2+1`, `3+0`, `5+0`, `5+3`, `10+0`, `15+10`) work; clocks start after White's first move, switch to `SS.d` under 20s, add increments, and support Pause/Resume.
- Undo (half-move), Reset (with confirmation if game in progress), Resign, Offer Draw, Flip, Auto-Flip, Mute/Unmute, and Copy FEN / Export PGN all work.
- Refreshing the browser mid-game restores board position (`FEN`), move history (`PGN`), clock times, and settings from `localStorage`.
- Production build succeeds with zero TypeScript/Vite errors and all Vitest tests pass.

## Out of Scope (Deferred)
- User accounts, login, or authentication (Level 2).
- Online multiplayer, WebSockets, or room codes (Level 2).
- Stockfish AI opponent or post-game engine analysis (Level 2/3).
- Server-side database, cloud game history, ratings (Elo/Glicko-2), puzzles, chat, spectator mode, anti-cheat (Level 2/3).

## Open Questions
None — decisions resolved:
1. **Audio:** Web Audio API synthesized tones (no external audio files; satisfies PRD 4.5 offline with global mute toggle).
2. **Board Themes:** Multiple selectable themes (Classic Green, Slate, Walnut, Ocean) with persistence in `localStorage`.
3. **Deployment:** Platform-agnostic static `dist/` build verified locally; hosting provider deferred.
