export type Player = "X" | "O";
export type Board = (Player | null)[];

const WINNING_COMBINATIONS = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8], // Rows
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8], // Cols
  [0, 4, 8],
  [2, 4, 6], // Diagonals
];

export function checkWinner(board: Board): Player | "Draw" | null {
  for (const [a, b, c] of WINNING_COMBINATIONS) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }

  if (board.every((cell) => cell !== null)) {
    return "Draw";
  }

  return null;
}

export type Difficulty = "Easy" | "Medium" | "Hard";

export function getCPUMove(
  board: Board,
  cpuPlayer: Player,
  difficulty: Difficulty
): number {
  const availSpots = board
    .map((val, idx) => (val === null ? idx : null))
    .filter((val) => val !== null) as number[];

  if (availSpots.length === 0) return -1;

  if (difficulty === "Easy") {
    // Random move
    return availSpots[Math.floor(Math.random() * availSpots.length)];
  }

  if (difficulty === "Medium") {
    // 40% chance of random move, 60% chance of best move
    if (Math.random() < 0.4) {
      return availSpots[Math.floor(Math.random() * availSpots.length)];
    }
    // Fall through to best move
  }

  // Hard or Medium (60%) -> Best move using Minimax
  return getBestMove(board, cpuPlayer);
}

export function getBestMove(board: Board, cpuPlayer: Player): number {
  const huPlayer: Player = cpuPlayer === "X" ? "O" : "X";

  function minimax(
    currentBoard: Board,
    player: Player
  ): { score: number; index?: number } {
    const availSpots = currentBoard
      .map((val, idx) => (val === null ? idx : null))
      .filter((val) => val !== null) as number[];

    const winner = checkWinner(currentBoard);
    if (winner === huPlayer) return { score: -10 };
    if (winner === cpuPlayer) return { score: 10 };
    if (winner === "Draw") return { score: 0 };

    const moves: { score: number; index: number }[] = [];

    for (let i = 0; i < availSpots.length; i++) {
      const move = { index: availSpots[i], score: 0 };
      currentBoard[availSpots[i]] = player;

      if (player === cpuPlayer) {
        const result = minimax(currentBoard, huPlayer);
        move.score = result.score;
      } else {
        const result = minimax(currentBoard, cpuPlayer);
        move.score = result.score;
      }

      currentBoard[availSpots[i]] = null;
      moves.push(move);
    }

    let bestMoveIdx = 0;
    if (player === cpuPlayer) {
      let bestScore = -Infinity;
      for (let i = 0; i < moves.length; i++) {
        if (moves[i].score > bestScore) {
          bestScore = moves[i].score;
          bestMoveIdx = i;
        }
      }
    } else {
      let bestScore = Infinity;
      for (let i = 0; i < moves.length; i++) {
        if (moves[i].score < bestScore) {
          bestScore = moves[i].score;
          bestMoveIdx = i;
        }
      }
    }

    return moves[bestMoveIdx];
  }

  return minimax([...board], cpuPlayer).index ?? -1;
}
