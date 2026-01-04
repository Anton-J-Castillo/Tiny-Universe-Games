import { Chess, Move } from "chess.js";

// Piece evaluation tables (relative to white)
const PIECE_VALUES: Record<string, number> = {
  p: 10,
  r: 50,
  n: 30,
  b: 30,
  q: 90,
  k: 900,
};

// Simplified piece-square tables to encourage central control and development
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 5, 5, 5, 5, 5, 5, 5],
  [1, 1, 2, 3, 3, 2, 1, 1],
  [0.5, 0.5, 1, 2.5, 2.5, 1, 0.5, 0.5],
  [0, 0, 0, 2, 2, 0, 0, 0],
  [0.5, -0.5, -1, 0, 0, -1, -0.5, 0.5],
  [0.5, 1, 1, -2, -2, 1, 1, 0.5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-5, -4, -3, -3, -3, -3, -4, -5],
  [-4, -2, 0, 0, 0, 0, -2, -4],
  [-3, 0, 1, 1.5, 1.5, 1, 0, -3],
  [-3, 0.5, 1.5, 2, 2, 1.5, 0.5, -3],
  [-3, 0, 1.5, 2, 2, 1.5, 0, -3],
  [-3, 0.5, 1, 1.5, 1.5, 1, 0.5, -3],
  [-4, -2, 0, 0.5, 0.5, 0, -2, -4],
  [-5, -4, -3, -3, -3, -3, -4, -5],
];

const EVAL_TABLES: Record<string, number[][]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  // We can add more tables for other pieces if needed for more advanced AI
};

function evaluateBoard(chess: Chess): number {
  let totalEvaluation = 0;
  const board = chess.board();

  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const piece = board[i][j];
      if (piece) {
        let value = PIECE_VALUES[piece.type] || 0;

        // Add positional value
        const table = EVAL_TABLES[piece.type];
        if (table) {
          const positionalValue =
            piece.color === "w" ? table[i][j] : table[7 - i][j];
          value += positionalValue;
        }

        totalEvaluation += piece.color === "w" ? value : -value;
      }
    }
  }
  return totalEvaluation;
}

function minimax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  isMaximizingPlayer: boolean
): number {
  if (depth === 0 || chess.isGameOver()) {
    return -evaluateBoard(chess);
  }

  const moves = chess.moves();

  if (isMaximizingPlayer) {
    let bestEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      bestEval = Math.max(
        bestEval,
        minimax(chess, depth - 1, alpha, beta, !isMaximizingPlayer)
      );
      chess.undo();
      alpha = Math.max(alpha, bestEval);
      if (beta <= alpha) break;
    }
    return bestEval;
  } else {
    let bestEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      bestEval = Math.min(
        bestEval,
        minimax(chess, depth - 1, alpha, beta, !isMaximizingPlayer)
      );
      chess.undo();
      beta = Math.min(beta, bestEval);
      if (beta <= alpha) break;
    }
    return bestEval;
  }
}

export function getBestMove(chess: Chess, difficulty: number): Move | null {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  // Difficulty map to depth
  // 1: Randomish (Depth 1)
  // 2: Novice (Depth 2)
  // 3: Casual (Depth 3)
  // 4: Intermediate (Depth 4)
  const depth = Math.max(1, Math.min(4, difficulty));

  let bestMove: Move | null = null;
  let bestValue = chess.turn() === "w" ? -Infinity : Infinity;

  // Simple shuffle to avoid determinism at same evaluation
  moves.sort(() => Math.random() - 0.5);

  for (const move of moves) {
    chess.move(move);
    const boardValue = minimax(
      chess,
      depth - 1,
      -Infinity,
      Infinity,
      chess.turn() === "w"
    );
    chess.undo();

    if (chess.turn() === "w") {
      if (boardValue > bestValue) {
        bestValue = boardValue;
        bestMove = move;
      }
    } else {
      if (boardValue < bestValue) {
        bestValue = boardValue;
        bestMove = move;
      }
    }
  }

  return bestMove;
}
