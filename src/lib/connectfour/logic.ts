export type Player = "R" | "Y" | null; // Red or Yellow
export type Board = Player[][]; // 6 rows x 7 columns

export const ROWS = 6;
export const COLS = 7;

export function createEmptyBoard(): Board {
  return Array(ROWS)
    .fill(null)
    .map(() => Array(COLS).fill(null));
}

export function isValidMove(board: Board, col: number): boolean {
  return col >= 0 && col < COLS && board[0][col] === null;
}

export function dropDisc(
  board: Board,
  col: number,
  player: Player
): Board | null {
  if (!isValidMove(board, col)) return null;

  const newBoard = board.map((row) => [...row]);
  for (let r = ROWS - 1; r >= 0; r--) {
    if (newBoard[r][col] === null) {
      newBoard[r][col] = player;
      return newBoard;
    }
  }
  return null;
}

export function checkWinner(board: Board): Player | "Draw" | null {
  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      if (
        board[r][c] &&
        board[r][c] === board[r][c + 1] &&
        board[r][c] === board[r][c + 2] &&
        board[r][c] === board[r][c + 3]
      ) {
        return board[r][c];
      }
    }
  }

  // Vertical
  for (let r = 0; r < ROWS - 3; r++) {
    for (let c = 0; c < COLS; c++) {
      if (
        board[r][c] &&
        board[r][c] === board[r + 1][c] &&
        board[r][c] === board[r + 2][c] &&
        board[r][c] === board[r + 3][c]
      ) {
        return board[r][c];
      }
    }
  }

  // Diagonal (down-right)
  for (let r = 0; r < ROWS - 3; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      if (
        board[r][c] &&
        board[r][c] === board[r + 1][c + 1] &&
        board[r][c] === board[r + 2][c + 2] &&
        board[r][c] === board[r + 3][c + 3]
      ) {
        return board[r][c];
      }
    }
  }

  // Diagonal (up-right)
  for (let r = 3; r < ROWS; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      if (
        board[r][c] &&
        board[r][c] === board[r - 1][c + 1] &&
        board[r][c] === board[r - 2][c + 2] &&
        board[r][c] === board[r - 3][c + 3]
      ) {
        return board[r][c];
      }
    }
  }

  if (board[0].every((cell) => cell !== null)) return "Draw";

  return null;
}

// Simple heuristic for CPU
function evaluateWindow(window: Player[], player: Player): number {
  const opponent = player === "R" ? "Y" : "R";
  let score = 0;

  const playerCount = window.filter((c) => c === player).length;
  const emptyCount = window.filter((c) => c === null).length;
  const opponentCount = window.filter((c) => c === opponent).length;

  if (playerCount === 4) score += 100;
  else if (playerCount === 3 && emptyCount === 1) score += 5;
  else if (playerCount === 2 && emptyCount === 2) score += 2;

  if (opponentCount === 3 && emptyCount === 1) score -= 4;

  return score;
}

function scorePosition(board: Board, player: Player): number {
  let score = 0;

  // Center column preference
  const centerCol = Math.floor(COLS / 2);
  const centerArray = board.map((row) => row[centerCol]);
  const centerCount = centerArray.filter((c) => c === player).length;
  score += centerCount * 3;

  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    const rowArray = board[r];
    for (let c = 0; c < COLS - 3; c++) {
      const window = rowArray.slice(c, c + 4);
      score += evaluateWindow(window, player);
    }
  }

  // Vertical
  for (let c = 0; c < COLS; c++) {
    const colArray = board.map((row) => row[c]);
    for (let r = 0; r < ROWS - 3; r++) {
      const window = colArray.slice(r, r + 4);
      score += evaluateWindow(window, player);
    }
  }

  // Diagonal
  for (let r = 0; r < ROWS - 3; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      const window = [
        board[r][c],
        board[r + 1][c + 1],
        board[r + 2][c + 2],
        board[r + 3][c + 3],
      ];
      score += evaluateWindow(window, player);
    }
  }

  for (let r = 0; r < ROWS - 3; r++) {
    for (let c = 0; c < COLS - 3; c++) {
      const window = [
        board[r + 3][c],
        board[r + 2][c + 1],
        board[r + 1][c + 2],
        board[r][c + 3],
      ];
      score += evaluateWindow(window, player);
    }
  }

  return score;
}

export function getBestMove(
  board: Board,
  player: Player,
  difficulty: "Easy" | "Medium" | "Hard"
): number {
  const validMoves = Array.from({ length: COLS }, (_, i) => i).filter((c) =>
    isValidMove(board, c)
  );

  if (difficulty === "Easy") {
    return validMoves[Math.floor(Math.random() * validMoves.length)];
  }

  let bestScore = -Infinity;
  let bestMove = validMoves[Math.floor(Math.random() * validMoves.length)];

  const depth = difficulty === "Medium" ? 2 : 4;

  for (const col of validMoves) {
    const tempBoard = dropDisc(board, col, player)!;
    const score = minimax(
      tempBoard,
      depth - 1,
      false,
      player,
      -Infinity,
      Infinity
    );
    if (score > bestScore) {
      bestScore = score;
      bestMove = col;
    }
  }

  return bestMove;
}

function minimax(
  board: Board,
  depth: number,
  isMaximizing: boolean,
  player: Player,
  alpha: number,
  beta: number
): number {
  const winner = checkWinner(board);
  const opponent = player === "R" ? "Y" : "R";

  if (winner === player) return 10000000;
  if (winner === opponent) return -10000000;
  if (winner === "Draw") return 0;
  if (depth === 0) return scorePosition(board, player);

  const validMoves = Array.from({ length: COLS }, (_, i) => i).filter((c) =>
    isValidMove(board, c)
  );

  if (isMaximizing) {
    let value = -Infinity;
    for (const col of validMoves) {
      const tempBoard = dropDisc(board, col, player)!;
      value = Math.max(
        value,
        minimax(tempBoard, depth - 1, false, player, alpha, beta)
      );
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  } else {
    let value = Infinity;
    for (const col of validMoves) {
      const tempBoard = dropDisc(board, col, opponent)!;
      value = Math.min(
        value,
        minimax(tempBoard, depth - 1, true, player, alpha, beta)
      );
      beta = Math.min(beta, value);
      if (alpha >= beta) break;
    }
    return value;
  }
}
