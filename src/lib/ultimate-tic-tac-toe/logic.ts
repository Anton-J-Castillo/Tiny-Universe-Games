export type Player = "X" | "O";
export type Cell = Player | null;
export type SmallBoard = Cell[];
export type BigBoard = SmallBoard[];
export type WinState = Player | "DRAW" | null;

export const GRID_SIZE = 3;

export function checkWinner(board: SmallBoard): WinState {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8], // Rows
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8], // Cols
    [0, 4, 8],
    [2, 4, 6], // Diagonals
  ];

  for (const line of lines) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a] as Player;
    }
  }

  if (board.every((cell) => cell !== null)) {
    return "DRAW";
  }

  return null;
}

export function isValidMove(
  bigBoard: BigBoard,
  activeSquare: number | null,
  bigIdx: number,
  smallIdx: number
): boolean {
  // If the game is over or a small board is won, we handle that elsewhere.
  // This function checks if the move is allowed based on activeSquare.

  // 1. Target cell must be empty
  if (bigBoard[bigIdx][smallIdx] !== null) return false;

  // 2. If activeSquare is restricted, bigIdx must match it
  if (activeSquare !== null && bigIdx !== activeSquare) return false;

  // 3. The target small board must not be finished (won or draw)
  if (checkWinner(bigBoard[bigIdx]) !== null) return false;

  return true;
}

export function getInitialBoard(): BigBoard {
  return Array(9)
    .fill(null)
    .map(() => Array(9).fill(null));
}
