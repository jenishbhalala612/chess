export interface PuzzleRecord {
  id: string;
  fen: string;
  moves: string[]; // UCI moves: moves[0] is opponent setup move, moves[1], moves[3]... are player moves
  rating: number;
  themes: string[];
  title: string;
}

export const CURATED_PUZZLES: PuzzleRecord[] = [
  {
    id: 'puz-fork-1',
    title: 'Scholar Attack & Fork',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 4 4',
    moves: ['g7g6', 'h5f3', 'f6g4', 'f3f7'],
    rating: 1100,
    themes: ['Mate in 2', 'Fork'],
  },
  {
    id: 'puz-backrank-1',
    title: 'Back-Rank Mate',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1',
    moves: ['g8h8', 'd1d8'],
    rating: 1050,
    themes: ['Back-Rank Mate'],
  },
  {
    id: 'puz-backrank-2',
    title: 'Back-Rank Deflection',
    fen: '3r2k1/5ppp/8/8/8/8/5PPK/3RR3 b - - 0 1',
    moves: ['d8d1', 'e1e8'],
    rating: 1200,
    themes: ['Back-Rank Mate'],
  },
  {
    id: 'puz-pin-1',
    title: 'Winning the Pinned Knight',
    fen: 'r1bqk2r/ppp2ppp/2n2n2/4p3/1bB1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 6',
    moves: ['c8g4', 'c4f7', 'e8f7', 'f3e5'],
    rating: 1320,
    themes: ['Pin', 'Fork'],
  },
  {
    id: 'puz-skewer-1',
    title: 'Rook Skewer on the E-File',
    fen: '4k3/8/8/3q4/8/8/8/R5K1 b - - 0 1',
    moves: ['d5e5', 'a1e1'],
    rating: 1250,
    themes: ['Skewer'],
  },
  {
    id: 'puz-mate2-1',
    title: 'Queen Sacrifice Deflection',
    fen: '4r1k1/5ppp/8/8/8/8/4QPPP/3R2K1 b - - 0 1',
    moves: ['e8e2', 'd1d8', 'e2e8', 'd8e8'],
    rating: 1450,
    themes: ['Mate in 2', 'Back-Rank Mate'],
  },
];
