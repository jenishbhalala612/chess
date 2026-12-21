# Implementation Plan: Chess Platform — Level 1 (Local 1v1 MVP)

## Dependency Graph
```text
Project Scaffold (Vite + React + TS + Tailwind + Vitest + chess.js + react-chessboard + lucide-react)
  ├── Types & Constants (src/types/chess.ts, src/lib/timeControls.ts, src/lib/themes.ts)
  │     ├── Persistence & Audio (src/lib/storage.ts, src/lib/sound.ts)
  │     │     └── Core Controller Hook (src/hooks/useChessGame.ts)
  │     │           ├── Board & Promotion UI (src/components/ChessBoardPanel.tsx)
  │     │           ├── Clocks & Player Banners (src/components/ClockBanner.tsx)
  │     │           ├── Controls & Move History (src/components/ControlsPanel.tsx, src/components/MoveHistory.tsx)
  │     │           └── Game Over Modal & App Layout (src/components/GameOverModal.tsx, src/App.tsx)
  └── Verification (npm test, npm run build, browser smoke check)
```

## Implementation Order & Vertical Slices
1. **Scaffold & Tooling:** Initialize Vite React-TS project, Tailwind CSS v4, `chess.js`, `react-chessboard`, `lucide-react`, and Vitest + React Testing Library. Verify `npm run build` and `npm test` run cleanly.
2. **Core Engine, Types & `useChessGame` Hook (TDD):** Define `LocalGameState`, time controls, board themes, `localStorage` persistence, Web Audio API sound cues, and implement `useChessGame.ts` with full FIDE rule tests (castling, en passant, promotion, checkmate, stalemate, 3-fold, insufficient material, 50-move, timeout, undo, resign, draw).
3. **Interactive Board & Promotion Modal:** Build `ChessBoardPanel.tsx` supporting drag-and-drop, click-to-move, legal move dots/rings, last-move highlight, red check highlight, board flip, and pawn promotion modal.
4. **Clocks, Controls, History & Themes:** Build `ClockBanner.tsx` (MM:SS / SS.d under 20s, captured pieces, material advantage), `MoveHistory.tsx` (2-column SAN), `ControlsPanel.tsx` (presets, pause/resume, undo, reset confirm, draw/resign, flip/auto-flip, theme selector, mute, FEN/PGN copy), and `GameOverModal.tsx`.
5. **Responsive Layout & Final Verification:** Assemble `App.tsx` (desktop side-by-side, mobile vertical stack), write component tests in `tests/App.test.tsx`, and run `npm test` + `npm run build`.

## Risks & Mitigations
- **`react-chessboard` v5 API differences:** Inspect installed package types (`node_modules/react-chessboard`) before wiring props so TypeScript types match exact version.
- **Timer drift & React re-renders:** Track active clock tick with `performance.now()` / `Date.now()` delta inside `useChessGame.ts` rather than naive `-100ms` subtraction.
- **Strict encapsulation:** UI components receive state + callbacks from `useChessGame.ts` only; never import `chess.js` outside `useChessGame.ts` (and `src/lib/` helpers if needed for pure material/captured calculation, or keep it all in `useChessGame.ts`).
