export type RatingCategory =
  | 'bullet'
  | 'blitz'
  | 'rapid'
  | 'puzzle'
  | 'fog'
  | '4player';

export interface GlickoTuple {
  rating: number;
  rd: number;
  volatility: number;
  games_played: number;
}

export const DEFAULT_GLICKO: GlickoTuple = {
  rating: 1200,
  rd: 350,
  volatility: 0.06,
  games_played: 0,
};

const SCALE = 173.7178;
const TAU = 0.5;

function g(phi: number): number {
  return 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
}

function E(mu: number, muJ: number, phiJ: number): number {
  return 1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)));
}

/**
 * Updates a player's Glicko-2 rating after a single match against opponent.
 * score: 1 = win, 0.5 = draw, 0 = loss
 */
export function updateGlicko2(
  player: GlickoTuple,
  opponent: GlickoTuple,
  score: 0 | 0.5 | 1,
): GlickoTuple {
  const mu = (player.rating - 1500) / SCALE;
  const phi = player.rd / SCALE;
  const sigma = player.volatility;

  const muJ = (opponent.rating - 1500) / SCALE;
  const phiJ = opponent.rd / SCALE;

  const gPhiJ = g(phiJ);
  const eVal = E(mu, muJ, phiJ);
  const v = 1 / (gPhiJ * gPhiJ * eVal * (1 - eVal));
  const delta = v * gPhiJ * (score - eVal);

  // Simplified volatility step (Illinois-style single iteration clamp)
  const a = Math.log(sigma * sigma);
  const f = (x: number) => {
    const ex = Math.exp(x);
    const num1 = ex * (delta * delta - phi * phi - v - ex);
    const den1 = 2 * Math.pow(phi * phi + v + ex, 2);
    return num1 / den1 - (x - a) / (TAU * TAU);
  };

  let A = a;
  let B =
    delta * delta > phi * phi + v
      ? Math.log(delta * delta - phi * phi - v)
      : a - TAU;

  if (f(B) > 0) {
    let k = 1;
    while (f(a - k * TAU) < 0 && k < 20) k++;
    B = a - k * TAU;
  }

  let fA = f(A);
  let fB = f(B);
  for (let i = 0; i < 20 && Math.abs(B - A) > 1e-6; i++) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA /= 2;
    }
    B = C;
    fB = fC;
  }

  const newSigma = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi * phi + newSigma * newSigma);
  const newPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const newMu = mu + newPhi * newPhi * gPhiJ * (score - eVal);

  return {
    rating: Math.round(Math.max(100, newMu * SCALE + 1500)),
    rd: Math.round(Math.min(350, Math.max(30, newPhi * SCALE))),
    volatility: Number(newSigma.toFixed(5)),
    games_played: player.games_played + 1,
  };
}

export function categoryFromTimeControl(initialMs: number): 'bullet' | 'blitz' | 'rapid' {
  if (initialMs < 180_000) return 'bullet';
  if (initialMs < 600_000) return 'blitz';
  return 'rapid';
}
