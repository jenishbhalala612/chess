# Tasks: Chess Platform — Level 1

## Task 1: Scaffold Vite + React + TS + Tailwind + Vitest
**Description:** Initialize the project in `c:\Jenish\Chess` with Vite (React + TypeScript), Tailwind CSS v4, `chess.js`, `react-chessboard`, `lucide-react`, and Vitest + `@testing-library/react`.
**Acceptance criteria:**
- [ ] `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, and `src/main.tsx` exist and build cleanly.
- [ ] `npm run build` and `npm test` execute without configuration errors.
**Verification:**
- [ ] `npm run build` exits 0
- [ ] `npm test` exits 0
**Dependencies:** None
**Files likely touched:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/index.css`

## Task 2: Types, Presets, Themes, Storage, Audio & `useChessGame` Hook
**Description:** Create `src/types/chess.ts`, `src/lib/timeControls.ts`, `src/lib/themes.ts`, `src/lib/storage.ts`, `src/lib/sound.ts`, and `src/hooks/useChessGame.ts`. Write comprehensive unit tests in `tests/useChessGame.test.ts` covering FIDE rules, special moves, endgame conditions, clocks, undo, and `localStorage` persistence.
**Acceptance criteria:**
- [ ] All FIDE rules, castling, en passant, promotion, and all 8 endgame statuses work accurately.
- [ ] Clocks start after White's first move, add increment on move, support pause/resume, and detect timeout (including insufficient-material draw on timeout).
- [ ] State auto-saves to `localStorage` and restores on reload.
- [ ] Multiple board themes and Web Audio API sound effects (with mute toggle) are supported.
**Verification:**
- [ ] `npm test` passes all `tests/useChessGame.test.ts` cases
- [ ] `npm run build` exits 0
**Dependencies:** Task 1
**Files likely touched:** `src/types/chess.ts`, `src/lib/timeControls.ts`, `src/lib/themes.ts`, `src/lib/storage.ts`, `src/lib/sound.ts`, `src/hooks/useChessGame.ts`, `tests/useChessGame.test.ts`

## Task 3: Interactive Board & Promotion Modal (`ChessBoardPanel.tsx`)
**Description:** Build `src/components/ChessBoardPanel.tsx` using `react-chessboard` with drag-and-drop, click-to-select/click-to-move, legal move dots/rings, last-move highlight, red check highlight, theme colors, and pawn promotion modal (Q/R/B/N).
**Acceptance criteria:**
- [ ] Both drag-and-drop and click-to-move work for legal moves; illegal moves snap back.
- [ ] Last move, legal targets, and king-in-check squares are highlighted.
- [ ] Promotion opens a modal to pick Q/R/B/N before committing the move.
**Verification:**
- [ ] `npm run build` exits 0
**Dependencies:** Task 2
**Files likely touched:** `src/components/ChessBoardPanel.tsx`

## Task 4: Clocks, Controls, Move History & Game Over Modal
**Description:** Build `ClockBanner.tsx`, `MoveHistory.tsx`, `ControlsPanel.tsx`, and `GameOverModal.tsx` with full support for time presets, pause/resume, undo, reset confirmation, offer draw, resign, flip/auto-flip, theme selector, mute toggle, and FEN/PGN copy.
**Acceptance criteria:**
- [ ] Clocks format as `MM:SS` and switch to `SS.d` under 20 seconds.
- [ ] Captured pieces and net material score (`P=1, N=3, B=3, R=5, Q=9`) display accurately.
- [ ] Move history renders 2-column SAN notation and auto-scrolls.
- [ ] All action buttons and modals work cleanly.
**Verification:**
- [ ] `npm run build` exits 0
**Dependencies:** Task 2
**Files likely touched:** `src/components/ClockBanner.tsx`, `src/components/MoveHistory.tsx`, `src/components/ControlsPanel.tsx`, `src/components/GameOverModal.tsx`

## Task 5: Responsive `App.tsx`, UI Tests & Final Verification
**Description:** Assemble `src/App.tsx` with responsive desktop (board left, controls right) and mobile (clock -> board -> clock -> controls) layout, add `tests/App.test.tsx`, and verify full test suite and production build.
**Acceptance criteria:**
- [ ] Desktop and mobile layouts fit cleanly without awkward scrolling.
- [ ] `tests/App.test.tsx` covers rendering, time control selection, controls, and game-over state.
- [ ] `npm test`, `npm run lint` (if configured), and `npm run build` all pass.
**Verification:**
- [ ] `npm test` exits 0
- [ ] `npm run build` exits 0
**Dependencies:** Task 3, Task 4
**Files likely touched:** `src/App.tsx`, `tests/App.test.tsx`
