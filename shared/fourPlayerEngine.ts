export type FourPlayerColor = 'red' | 'blue' | 'yellow' | 'green';
export type FourPieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type FourPlayerSubMode = 'ffa' | 'teams';

export interface FourPiece {
  type: FourPieceType;
  color: FourPlayerColor;
  dead?: boolean;
}

export interface FourMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  promotion?: 'q' | 'r' | 'b' | 'n';
}

export const FOUR_TURN_ORDER: FourPlayerColor[] = ['red', 'blue', 'yellow', 'green'];

const PIECE_SCORE: Record<FourPieceType, number> = {
  p: 1,
  n: 3,
  b: 5,
  r: 5,
  q: 9,
  k: 20,
};

/**
 * 14x14 cross board with four 3x3 corners removed (160 playable squares).
 */
export function isPlayableSquare(row: number, col: number): boolean {
  if (row < 0 || row >= 14 || col < 0 || col >= 14) return false;
  const inTop = row < 3;
  const inBottom = row >= 11;
  const inLeft = col < 3;
  const inRight = col >= 11;
  if ((inTop || inBottom) && (inLeft || inRight)) return false;
  return true;
}

function backRankOrder(reverse: boolean): FourPieceType[] {
  const base: FourPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  return reverse ? [...base].reverse() : base;
}

export class FourPlayerEngine {
  public board: Array<Array<FourPiece | null>>;
  public turn: FourPlayerColor = 'red';
  public eliminated = new Set<FourPlayerColor>();
  public scores: Record<FourPlayerColor, number> = {
    red: 0,
    blue: 0,
    yellow: 0,
    green: 0,
  };
  public subMode: FourPlayerSubMode;
  public winner: FourPlayerColor | 'red_yellow' | 'blue_green' | null = null;
  public status: 'playing' | 'finished' = 'playing';
  public moveHistory: Array<{ color: FourPlayerColor; move: FourMove; captured?: FourPieceType }> = [];

  constructor(subMode: FourPlayerSubMode = 'ffa') {
    this.subMode = subMode;
    this.board = Array.from({ length: 14 }, () => Array<FourPiece | null>(14).fill(null));
    this.setupInitialBoard();
  }

  private setupInitialBoard(): void {
    // Red (Bottom: rows 12, 13; cols 3..10)
    const redBack = backRankOrder(false);
    for (let i = 0; i < 8; i++) {
      this.board[13][3 + i] = { type: redBack[i], color: 'red' };
      this.board[12][3 + i] = { type: 'p', color: 'red' };
    }

    // Yellow (Top: rows 0, 1; cols 3..10)
    const yellowBack = backRankOrder(true);
    for (let i = 0; i < 8; i++) {
      this.board[0][3 + i] = { type: yellowBack[i], color: 'yellow' };
      this.board[1][3 + i] = { type: 'p', color: 'yellow' };
    }

    // Blue (Left: cols 0, 1; rows 3..10)
    const blueBack = backRankOrder(false);
    for (let i = 0; i < 8; i++) {
      this.board[3 + i][0] = { type: blueBack[i], color: 'blue' };
      this.board[3 + i][1] = { type: 'p', color: 'blue' };
    }

    // Green (Right: cols 12, 13; rows 3..10)
    const greenBack = backRankOrder(true);
    for (let i = 0; i < 8; i++) {
      this.board[3 + i][13] = { type: greenBack[i], color: 'green' };
      this.board[3 + i][12] = { type: 'p', color: 'green' };
    }
  }

  private isTeammate(a: FourPlayerColor, b: FourPlayerColor): boolean {
    if (this.subMode !== 'teams') return false;
    return (
      (a === 'red' && b === 'yellow') ||
      (a === 'yellow' && b === 'red') ||
      (a === 'blue' && b === 'green') ||
      (a === 'green' && b === 'blue')
    );
  }

  getLegalTargets(row: number, col: number): Array<{ row: number; col: number; isCapture: boolean }> {
    if (this.status !== 'playing') return [];
    const piece = this.board[row]?.[col];
    if (!piece || piece.dead || piece.color !== this.turn) return [];

    const targets: Array<{ row: number; col: number; isCapture: boolean }> = [];
    const canOccupy = (r: number, c: number): 'empty' | 'capture' | 'blocked' => {
      if (!isPlayableSquare(r, c)) return 'blocked';
      const target = this.board[r][c];
      if (!target) return 'empty';
      if (target.dead) return 'capture';
      if (target.color === piece.color || this.isTeammate(piece.color, target.color)) {
        return 'blocked';
      }
      return 'capture';
    };

    const addRay = (dr: number, dc: number) => {
      for (let step = 1; step < 14; step++) {
        const nr = row + dr * step;
        const nc = col + dc * step;
        const res = canOccupy(nr, nc);
        if (res === 'blocked') break;
        targets.push({ row: nr, col: nc, isCapture: res === 'capture' });
        if (res === 'capture') break;
      }
    };

    switch (piece.type) {
      case 'p': {
        const [dr, dc, startRow, startCol] =
          piece.color === 'red'
            ? [-1, 0, 12, -1]
            : piece.color === 'yellow'
              ? [1, 0, 1, -1]
              : piece.color === 'blue'
                ? [0, 1, -1, 1]
                : [0, -1, -1, 12];

        const nr1 = row + dr;
        const nc1 = col + dc;
        if (isPlayableSquare(nr1, nc1) && !this.board[nr1][nc1]) {
          targets.push({ row: nr1, col: nc1, isCapture: false });
          const isStart = (startRow !== -1 && row === startRow) || (startCol !== -1 && col === startCol);
          if (isStart) {
            const nr2 = row + dr * 2;
            const nc2 = col + dc * 2;
            if (isPlayableSquare(nr2, nc2) && !this.board[nr2][nc2]) {
              targets.push({ row: nr2, col: nc2, isCapture: false });
            }
          }
        }

        const diags: Array<[number, number]> =
          dr !== 0
            ? [[dr, -1], [dr, 1]]
            : [[-1, dc], [1, dc]];
        for (const [ddr, ddc] of diags) {
          const cr = row + ddr;
          const cc = col + ddc;
          if (canOccupy(cr, cc) === 'capture') {
            targets.push({ row: cr, col: cc, isCapture: true });
          }
        }
        break;
      }
      case 'n': {
        const jumps = [
          [1, 2], [2, 1], [2, -1], [1, -2],
          [-1, -2], [-2, -1], [-2, 1], [-1, 2],
        ];
        for (const [dr, dc] of jumps) {
          const res = canOccupy(row + dr, col + dc);
          if (res !== 'blocked') {
            targets.push({ row: row + dr, col: col + dc, isCapture: res === 'capture' });
          }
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
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const res = canOccupy(row + dr, col + dc);
            if (res !== 'blocked') {
              targets.push({ row: row + dr, col: col + dc, isCapture: res === 'capture' });
            }
          }
        }
        break;
    }

    return targets;
  }

  private isPromotionTarget(color: FourPlayerColor, toRow: number, toCol: number): boolean {
    if (color === 'red') return toRow <= 6;
    if (color === 'yellow') return toRow >= 7;
    if (color === 'blue') return toCol >= 7;
    return toCol <= 6;
  }

  makeMove(move: FourMove): { ok: true; eliminatedPlayer?: FourPlayerColor } | { ok: false; reason: string } {
    if (this.status !== 'playing') return { ok: false, reason: 'Game finished' };
    const piece = this.board[move.fromRow]?.[move.fromCol];
    if (!piece || piece.color !== this.turn || piece.dead) {
      return { ok: false, reason: 'Not your piece or not your turn' };
    }

    const targets = this.getLegalTargets(move.fromRow, move.fromCol);
    if (!targets.some((t) => t.row === move.toRow && t.col === move.toCol)) {
      return { ok: false, reason: 'Illegal move' };
    }

    const captured = this.board[move.toRow][move.toCol];
    let promotedType = piece.type;
    if (piece.type === 'p' && this.isPromotionTarget(piece.color, move.toRow, move.toCol)) {
      promotedType = move.promotion ?? 'q';
    }

    this.board[move.fromRow][move.fromCol] = null;
    this.board[move.toRow][move.toCol] = { type: promotedType, color: piece.color };

    let eliminatedPlayer: FourPlayerColor | undefined;
    if (captured && !captured.dead) {
      this.scores[piece.color] += PIECE_SCORE[captured.type];
      if (captured.type === 'k') {
        this.eliminatePlayer(captured.color);
        eliminatedPlayer = captured.color;
      }
    }

    this.moveHistory.push({
      color: this.turn,
      move,
      captured: captured?.type,
    });

    this.checkWinCondition(piece.color, eliminatedPlayer);
    if (this.status === 'playing') {
      this.advanceTurn();
    }

    return { ok: true, eliminatedPlayer };
  }

  eliminatePlayer(color: FourPlayerColor): void {
    if (this.eliminated.has(color)) return;
    this.eliminated.add(color);
    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < 14; c++) {
        const p = this.board[r][c];
        if (p && p.color === color) {
          p.dead = true;
        }
      }
    }
    if (this.turn === color && this.status === 'playing') {
      this.advanceTurn();
    }
    this.checkWinCondition(color, color);
  }

  private checkWinCondition(actor: FourPlayerColor, eliminated?: FourPlayerColor): void {
    if (this.subMode === 'teams' && eliminated) {
      this.status = 'finished';
      this.winner = eliminated === 'blue' || eliminated === 'green' ? 'red_yellow' : 'blue_green';
      return;
    }

    const alive = FOUR_TURN_ORDER.filter((c) => !this.eliminated.has(c));
    if (alive.length <= 1) {
      this.status = 'finished';
      if (alive.length === 1) {
        this.winner = alive[0];
      } else {
        this.winner = actor;
      }
    }
  }

  private advanceTurn(): void {
    const idx = FOUR_TURN_ORDER.indexOf(this.turn);
    for (let offset = 1; offset <= 4; offset++) {
      const next = FOUR_TURN_ORDER[(idx + offset) % 4];
      if (!this.eliminated.has(next)) {
        this.turn = next;
        return;
      }
    }
  }
}
