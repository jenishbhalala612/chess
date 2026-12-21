# Design System & Aesthetic Direction: Chess Platform

**Aesthetic Direction:** *Tactile Editorial Modernism*  
**Vibe:** A quiet, architectural chess club meets a Swiss-grid print publication—warm, focused, and distraction-free.

---

## 1. Design Philosophy

Most modern web apps—and especially AI-generated templates—suffer from visual noise: glowing neon gradients, floating glass cards, and generic rounded boxes. Chess is a game of deep focus, spatial clarity, and timeless craft.

This design system follows three core principles:
1. **Board-First Hierarchy:** The chessboard is the undisputed centerpiece. Every surrounding panel (clocks, notation, chat) uses low-contrast, calm surfaces so your eyes naturally lock onto the 64 squares.
2. **Tactile, Not Glossy:** Favor matte surfaces, crisp `1px` architectural hairlines, and warm organic neutrals (charcoal, walnut, alabaster, forest green) over synthetic pure blacks (`#000000`) and harsh drop shadows.
3. **Typography as Interface:** Use editorial typography and razor-sharp monospace numbers (`tabular-nums`) to create structure and hierarchy without needing heavy decorative boxes.

---

## 2. Anti-Patterns (Avoiding the "AI-Generated" Look)

Strictly **do not** use any of the following in this project:
* **No Purple/Blue/Cyan Gradients:** Zero neon glows, mesh backgrounds, or gradient text headings.
* **No Glassmorphism:** No `backdrop-blur` translucent cards floating over busy backgrounds. Use solid, grounded surfaces.
* **No Generic SaaS Layouts:** No oversized hero sections with "3 feature cards with glowing icons" on the home screen. Drop players straight into a clean, playable board or a crisp mode selector.
* **No Over-Rounded "Bubble" UI:** Avoid `rounded-3xl` everywhere. Use restrained, precise corner radii (`2px`–`6px`) that echo the geometry of a chessboard.
* **No Bouncy Animations:** Pieces should glide with physical weight and snap cleanly—never bounce or overshoot.

---

## 3. Color System

The palette defaults to **Clubhouse Dark** (engineered for zero eye strain during long sessions) with an optional **Editorial Light** mode.

### 3.1 Clubhouse Dark (Default)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#161512` | Main app background (warm espresso charcoal) |
| `--bg-surface` | `#1F1D19` | Side panels, move list, modals |
| `--bg-elevated` | `#2A2722` | Hover states, active buttons, input fields |
| `--border-hairline` | `#33302A` | Crisp `1px` dividers between panels |
| `--text-primary` | `#ECE9E2` | Warm off-white primary text |
| `--text-secondary` | `#9E998E` | Muted labels, timestamps, inactive clocks |
| `--text-muted` | `#66625A` | Move numbers (`1.`, `2.`), disabled states |

### 3.2 Editorial Light (Daylight Mode)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F4F1EA` | Warm archival paper background |
| `--bg-surface` | `#EAE5DB` | Side panels, move list |
| `--bg-elevated` | `#DFD9CC` | Hover states, secondary buttons |
| `--border-hairline` | `#D1CABC` | Crisp `1px` structural borders |
| `--text-primary` | `#1A1917` | Deep ink text |
| `--text-secondary` | `#635F56` | Secondary labels |

### 3.3 Restrained Semantic Accents
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--accent-primary` | `#2F6B4F` | Primary CTA ("Play", "New Game"), active turn indicator (Tournament Forest) |
| `--accent-primary-hover` | `#397E5E` | Primary CTA hover |
| `--accent-brass` | `#C99A49` | Last-move highlight, rating badges, trophies, best-move arrows |
| `--accent-danger` | `#B83B3B` | King in check, low-time clock warning (`<20s`), resign, blunder tag |
| `--accent-info` | `#4A7C9B` | Inaccuracy tag, spectator badge, draw offer |

---

## 4. Typography

Pair a refined **editorial serif** for brand identity and game-over headlines with a **clean humanist sans** for UI controls and a **strict monospace** for all chess data.

* **Display / Brand / Headlines:** `Newsreader` or `Instrument Serif` (Google Fonts, Free)
  * Used sparingly: App wordmark, "Checkmate", "Victory", and section titles. Gives an unmistakable literary, high-craft chess aesthetic.
* **UI Controls & Labels:** `Plus Jakarta Sans` or `DM Sans` (Google Fonts, Free)
  * Clean, legible, slightly geometric without feeling sterile.
* **Clocks, Move Notation (SAN), Ratings & FEN:** `JetBrains Mono` or `IBM Plex Mono` (Google Fonts, Free)
  * **CRITICAL RULE:** Always apply `font-variant-numeric: tabular-nums;` to clocks and move lists so digits never jitter horizontally as seconds tick down.

---

## 5. Board & Piece Craft

### 5.1 Curated Board Themes
Offer 4 tactile, low-glare board themes instead of garish neon skins:
1. **Walnut & Maple (Default):** Light `#E6D5B8` / Dark `#9C7652`
2. **Tournament Club:** Light `#EEEED2` / Dark `#5B7A58` (muted, classy forest green—not harsh lime)
3. **Slate & Limestone:** Light `#D9DDE0` / Dark `#6C7A86`
4. **Newspaper Ink (High Contrast):** Light `#F2EFE9` / Dark `#4A4843`

### 5.2 Board Details & Highlights
* **Coordinates (`a–h`, `1–8`):** Placed *inside* the corner edge of the border squares in `10px` uppercase monospace, using the opposite square's color at `65%` opacity. No thick outer wooden frame.
* **Last Move:** Subtle warm brass tint (`rgba(201, 154, 73, 0.38)`) on origin and destination squares.
* **Legal Moves:**
  * Empty square: Small, centered matte dot (`24%` width, `rgba(22, 21, 18, 0.25)`).
  * Capturable piece: Clean corner brackets or a thin outer ring (`rgba(22, 21, 18, 0.28)`).
* **Check:** Soft radial crimson vignette (`radial-gradient`) directly behind the King's square—unmistakable without blinding the player.
* **Piece Set:** Use clean, classic Staunton vector SVGs (e.g., open-source **Cburnett** or **Merida** sets) with crisp silhouettes.

### 5.3 Variant Visual Treatments (Level 3)
* **Fog of War:** Hidden squares are covered with a matte charcoal-slate veil (`#1A1916` at `92%` opacity) with a faint diagonal hatching pattern so players immediately distinguish "fog" from "dark squares."
* **4-Player Chess:** Muted, distinguishable heritage colors for the four armies—**Crimson** (`#B83B3B`), **Cobalt** (`#3B6EA5`), **Ochre** (`#C99A49`), and **Forest** (`#3A7D56`)—with eliminated players' pieces desaturating to `#55524C`.

---

## 6. Layout Architecture

### 6.1 Desktop Layout (`>= 1024px`)
A strict, single-viewport (`100dvh`, no page scroll) architectural grid with generous breathing room:

```text
+-------------------------------------------------------------------+
|  [WORDMARK]   Play   Puzzles   Variants   [Theme]   [Profile]     |  <- 56px slim top bar (1px bottom border)
+-------------------------------------------------------------------+
|                                                                   |
|     +-------------------------------+   +---------------------+   |
|     | [Opponent Name] [Mat +2] [CLK]|   |  MOVE HISTORY       |   |
|     +-------------------------------+   |  1. e4      e5      |   |
|     |                               |   |  2. Nf3     Nc6     |   |
|     |                               |   |  3. Bb5     a6      |   |
|     |         8 x 8  BOARD          |   |  ...                |   |
|     |     (Max height: 78dvh)       |   +---------------------+   |
|     |                               |   |  [Undo] [Flip] [FEN]|   |
|     |                               |   |  [Draw] [Resign]    |   |
|     +-------------------------------+   +---------------------+   |
|     | [Your Name]     [Mat   ] [CLK]|   |  Room Chat / Eval   |   |
|     +-------------------------------+   +---------------------+   |
|                                                                   |
+-------------------------------------------------------------------+
```

### 6.2 Mobile Layout (`< 768px`)
Zero horizontal padding on the board so it spans **100% of the viewport width** for comfortable thumb play:
1. Compact Top Bar (`44px`)
2. Top Player Banner + Clock
3. **Edge-to-Edge 8×8 Board**
4. Bottom Player Banner + Clock
5. Horizontal single-line scrolling Move Strip (`1. e4 e5 2. Nf3...`)
6. Fixed Bottom Action Bar (`Undo`, `Flip`, `Resign`, `Menu`)

---

## 7. Key Component Specifications

### 7.1 Chess Clocks
* **Typography:** `JetBrains Mono`, `22px`–`28px` bold, `tabular-nums`.
* **Inactive State:** Muted surface (`--bg-surface`), secondary text, `1px` hairline border.
* **Active State:** Crisp high-contrast background (`#ECE9E2` with `#161512` text in Dark Mode) with a `3px` left accent bar in `--accent-primary`.
* **Low Time (`< 20s`):** Switches to `SS.d` format; background shifts to subtle crimson tint with `--accent-danger` border.

### 7.2 Move History Panel
* Strict two-column table (`White | Black`) with alternating subtle zebra striping (`rgba(255,255,255,0.02)`).
* Current/selected ply highlighted with a crisp `--bg-elevated` pill and `--accent-brass` text.
* Clicking any past move lets the user inspect the board state (in Replay/Analysis mode).

### 7.3 Modals (Pawn Promotion & Game Over)
* **Pawn Promotion:** Appears directly anchored over the promotion file (4 vertical squares) rather than a generic centered popup—faster for muscle memory and feels native to the board.
* **Game Over:** Minimalist editorial card with a serif headline (*"Checkmate"*), subtle subtitle (*"White wins • 34 moves"*), and two clean buttons: **Rematch** (primary) and **Review Game** (secondary).

---

## 8. Motion & Audio Feedback

* **Piece Movement:** `120ms cubic-bezier(0.2, 0.8, 0.2, 1)` for click-to-move and opponent moves. Instant (`0ms`) snap when releasing a dragged piece.
* **UI Transitions:** `150ms ease-out` for hover states and panel toggles.
* **Sound Design:** Crisp, organic wooden-piece acoustics (using Lichess's open-source sound set):
  * *Move:* Soft wooden thud.
  * *Capture:* Sharper, slightly heavier clack.
  * *Check:* Subtle metallic chime.
  * *Game Over:* Low resonant chord.

---

## 9. Starter CSS Variables (Copy-Paste Ready)

```css
:root {
  /* Clubhouse Dark (Default) */
  --bg-canvas: #161512;
  --bg-surface: #1F1D19;
  --bg-elevated: #2A2722;
  --border-hairline: #33302A;

  --text-primary: #ECE9E2;
  --text-secondary: #9E998E;
  --text-muted: #66625A;

  --accent-primary: #2F6B4F;
  --accent-primary-hover: #397E5E;
  --accent-brass: #C99A49;
  --accent-danger: #B83B3B;
  --accent-info: #4A7C9B;

  /* Default Board: Walnut & Maple */
  --board-light: #E6D5B8;
  --board-dark: #9C7652;
  --board-highlight: rgba(201, 154, 73, 0.38);

  /* Typography */
  --font-display: 'Newsreader', Georgia, serif;
  --font-sans: 'Plus Jakarta Sans', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;

  /* Geometry */
  --radius-sm: 2px;
  --radius-md: 4px;
  --radius-lg: 6px;
}

[data-theme="light"] {
  --bg-canvas: #F4F1EA;
  --bg-surface: #EAE5DB;
  --bg-elevated: #DFD9CC;
  --border-hairline: #D1CABC;

  --text-primary: #1A1917;
  --text-secondary: #635F56;
  --text-muted: #8C867A;
}
```