import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

export interface FogSquarePiece {
  type: PieceSymbol;
  color: Color;
}

export interface FogPlayerView {
  visibleSquares: string[];
  visiblePieces: Record<string, FogSquarePiece>;
  turn: Color;
  status: 'waiting' | 'playing' | 'king_captured' | 'resigned' | 'timeout' | 'aborted';
  winner: Color | null;
  lastMoveVisible: { from: string; to: string } | null;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

function squareToCoords(sq: string): [number, number] {
  return [FILES.indexOf(sq[0] as (typeof FILES)[number]), Number(sq[1]) - 1];
}

function coordsToSquare(f: number, r: number): Square | null {
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return `${FILES[f]}${RANKS[r]}` as Square;
}

export class FogOfWarEngine {
  private chess: Chess;
  public winner: Color | null = null;
  public status: 'playing' | 'king_captured' = 'playing';
  public moveLog: Array<{ from: string; to: string; promotion?: string; san: string; fen: string }> = [];

  constructor(fen?: string) {
    this.chess = new Chess(fen);
  }

  getFen(): string {
    return this.chess.fen();
  }

  getPgn(): string {
    return this.chess.pgn();
  }

  getTurn(): Color {
    return this.chess.turn();
  }

  getPiece(sq: string): FogSquarePiece | null {
    const p = this.chess.get(sq as Square);
    return p ? { type: p.type, color: p.color } : null;
  }

  /**
   * Generate pseudo-legal moves for a color (Dark Chess has no check restriction:
   * a king may move into danger, and pieces may move even if pinned).
   */
  getLegalMovesForSquare(square: string, color: Color): Array<{ to: string; promotion?: boolean }> {
    if (this.status !== 'playing' || this.chess.turn() !== color) return [];
    const piece = this.chess.get(square as Square);
    if (!piece || piece.color !== color) return [];

    const targets = this.computePieceReachableSquares(square, piece.type, piece.color, true);
    const isPromoRank = (to: string) =>
      piece.type === 'p' && ((color === 'w' && to[1] === '8') || (color === 'b' && to[1] === '1'));

    return targets.map((to) => ({
      to,
      promotion: isPromoRank(to),
    }));
  }

  private computePieceReachableSquares(
    square: string,
    type: PieceSymbol,
    color: Color,
    forMovement: boolean,
  ): string[] {
    const [f, r] = squareToCoords(square);
    const out: string[] = [];

    const addRay = (df: number, dr: number) => {
      for (let step = 1; step < 8; step++) {
        const sq = coordsToSquare(f + df * step, r + dr * step);
        if (!sq) break;
        const occ = this.chess.get(sq);
        if (!occ) {
          out.push(sq);
        } else {
          if (occ.color !== color || !forMovement) out.push(sq);
          break;
        }
      }
    };

    switch (type) {
      case 'p': {
        const dir = color === 'w' ? 1 : -1;
        const startRank = color === 'w' ? 1 : 6;
        const fwd1 = coordsToSquare(f, r + dir);
        if (fwd1 && !this.chess.get(fwd1)) {
          out.push(fwd1);
          if (r === startRank) {
            const fwd2 = coordsToSquare(f, r + dir * 2);
            if (fwd2 && !this.chess.get(fwd2)) out.push(fwd2);
          }
        }
        for (const df of [-1, 1]) {
          const diag = coordsToSquare(f + df, r + dir);
          if (diag) {
            const occ = this.chess.get(diag);
            if (occ && occ.color !== color) {
              out.push(diag);
            }
          }
        }
        break;
      }
      case 'n': {
        const jumps = [
          [1, 2], [2, 1], [2, -1], [1, -2],
          [-1, -2], [-2, -1], [-2, 1], [-1, 2],
        ];
        for (const [df, dr] of jumps) {
          const sq = coordsToSquare(f + df, r + dr);
          if (!sq) continue;
          const occ = this.chess.get(sq);
          if (!occ || occ.color !== color) out.push(sq);
        }
        break;
      }
      case 'b':
        addRay(1, 1); addRay(1, -1); addRay(-1, 1); addRay(-1, -1);
        break;
      case 'r':
        addRay(1, 0); addRay(-1, 0); addRay(0, 1); addRay(0, -1);
        break;
      case 'q':
        addRay(1, 1); addRay(1, -1); addRay(-1, 1); addRay(-1, -1);
        addRay(1, 0); addRay(-1, 0); addRay(0, 1); addRay(0, -1);
        break;
      case 'k':
        for (let df = -1; df <= 1; df++) {
          for (let dr = -1; dr <= 1; dr++) {
            if (df === 0 && dr === 0) continue;
            const sq = coordsToSquare(f + df, r + dr);
            if (!sq) continue;
            const occ = this.chess.get(sq);
            if (!occ || occ.color !== color) out.push(sq);
          }
        }
        break;
    }

    return out;
  }

  /**
   * Executes a move in Dark Chess.
   * Because chess.js forbids moving into check, we apply the move directly on the board
   * if it is pseudo-legal, and detect if the opponent's King was physically captured.
   */
  makeMove(
    from: string,
    to: string,
    promotion: 'q' | 'r' | 'b' | 'n' = 'q',
  ): { ok: true; capturedKing: boolean; san: string } | { ok: false; reason: string } {
    if (this.status !== 'playing') return { ok: false, reason: 'Game already ended' };
    const turn = this.chess.turn();
    const legal = this.getLegalMovesForSquare(from, turn);
    const match = legal.find((m) => m.to === to);
    if (!match) return { ok: false, reason: 'Illegal move' };

    const moving = this.chess.get(from as Square)!;
    const target = this.chess.get(to as Square);
    const capturedKing = Boolean(target && target.type === 'k');

    const finalType: PieceSymbol = match.promotion ? promotion : moving.type;
    const san = `${moving.type === 'p' ? '' : moving.type.toUpperCase()}${target ? 'x' : ''}${to}${match.promotion ? `=${promotion.toUpperCase()}` : ''}`;

    // Mutate board directly to allow moving into/through check
    this.chess.remove(from as Square);
    this.chess.put({ type: finalType, color: turn }, to as Square);

    if (capturedKing) {
      this.status = 'king_captured';
      this.winner = turn;
    } else {
      // Flip turn in FEN
      const parts = this.chess.fen().split(' ');
      parts[1] = turn === 'w' ? 'b' : 'w';
      parts[3] = '-';
      parts[4] = moving.type === 'p' || target ? '0' : String(Number(parts[4]) + 1);
      if (turn === 'b') parts[5] = String(Number(parts[5]) + 1);
      try {
        this.chess = new Chess(parts.join(' '), { skipValidation: true });
      } catch {
        // If king missing or custom state, keep board
      }
    }

    this.moveLog.push({
      from,
      to,
      promotion: match.promotion ? promotion : undefined,
      san,
      fen: this.chess.fen(),
    });

    return { ok: true, capturedKing, san };
  }

  /**
   * Computes the sanitized visibility mask for one player.
   * Hidden opponent squares are completely omitted.
   */
  getPlayerVisibility(color: Color): {
    visibleSquares: string[];
    visiblePieces: Record<string, FogSquarePiece>;
  } {
    const visible = new Set<string>();
    const visiblePieces: Record<string, FogSquarePiece> = {};

    const board = this.chess.board();
    for (const row of board) {
      for (const cell of row) {
        if (!cell || cell.color !== color) continue;
        visible.add(cell.square);
        const reach = this.computePieceReachableSquares(cell.square, cell.type, color, true);
        for (const sq of reach) visible.add(sq);
      }
    }

    for (const sq of visible) {
      const p = this.chess.get(sq as Square);
      if (p) visiblePieces[sq] = { type: p.type, color: p.color };
    }

    return {
      visibleSquares: Array.from(visible),
      visiblePieces,
    };
  }
}
