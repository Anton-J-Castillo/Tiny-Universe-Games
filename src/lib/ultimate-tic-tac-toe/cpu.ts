import { BigBoard, checkWinner, Player, SmallBoard } from "./logic";

export function getBestMove(
  board: BigBoard,
  activeSquare: number | null,
  player: Player
): { bigIdx: number; smallIdx: number } {
  const opponent: Player = player === "X" ? "O" : "X";
  const possibleMoves: { bigIdx: number; smallIdx: number }[] = [];

  // 1. Identify all valid boards we can play in
  const targetBoards =
    activeSquare !== null
      ? [activeSquare]
      : [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(
          (idx) => checkWinner(board[idx]) === null
        );

  for (const bIdx of targetBoards) {
    for (let sIdx = 0; sIdx < 9; sIdx++) {
      if (board[bIdx][sIdx] === null) {
        possibleMoves.push({ bigIdx: bIdx, smallIdx: sIdx });
      }
    }
  }

  if (possibleMoves.length === 0) return { bigIdx: -1, smallIdx: -1 };

  // 2. Score each move
  const scoredMoves = possibleMoves.map((move) => {
    let score = 0;
    const { bigIdx, smallIdx } = move;

    // A. Win small board
    if (canWinSmallBoard(board[bigIdx], smallIdx, player)) {
      score += 100;
    }

    // B. Block opponent win in small board
    if (canWinSmallBoard(board[bigIdx], smallIdx, opponent)) {
      score += 80;
    }

    // C. Avoid sending opponent to a small board they can win
    const nextBoardWinner = checkWinner(board[smallIdx]);
    if (nextBoardWinner === null) {
      if (hasImmediateWin(board[smallIdx], opponent)) {
        score -= 60;
      }
    } else {
      // Sending them to a wildcard board is risky
      score -= 40;
    }

    // D. Strategic positions
    if (smallIdx === 4) score += 15; // Center
    if ([0, 2, 6, 8].includes(smallIdx)) score += 5; // Corners

    return { ...move, score };
  });

  // Pick the best score
  scoredMoves.sort((a, b) => b.score - a.score);
  const maxScore = scoredMoves[0].score;
  const topMoves = scoredMoves.filter((m) => m.score === maxScore);

  return topMoves[Math.floor(Math.random() * topMoves.length)];
}

function canWinSmallBoard(
  smallBoard: SmallBoard,
  idx: number,
  player: Player
): boolean {
  const testBoard = [...smallBoard];
  testBoard[idx] = player;
  return checkWinner(testBoard) === player;
}

function hasImmediateWin(smallBoard: SmallBoard, player: Player): boolean {
  for (let i = 0; i < 9; i++) {
    if (smallBoard[i] === null && canWinSmallBoard(smallBoard, i, player)) {
      return true;
    }
  }
  return false;
}
