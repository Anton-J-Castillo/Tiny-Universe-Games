import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Square, Color, PieceSymbol, Chess, Move } from "chess.js";
import { PIECE_IMAGES } from "@/lib/chess/logic";

interface ChessBoardProps {
  chess: Chess;
  board: ({ square: Square; type: PieceSymbol; color: Color } | null)[][];
  onMove: (from: string, to: string) => void;
  turn: Color;
  myColor?: Color | null;
  lastMove?: { from: string; to: string } | null;
  checkSquare?: Square | null;
  disabled?: boolean;
}

export function ChessBoard({
  chess,
  board,
  onMove,
  turn,
  myColor,
  lastMove,
  checkSquare,
  disabled = false,
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [validMoves, setValidMoves] = useState<string[]>([]);

  // Convert row/col to algebraic notation
  const toAlgebraic = (row: number, col: number): string => {
    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const ranks = ["8", "7", "6", "5", "4", "3", "2", "1"];
    return `${files[col]}${ranks[row]}`;
  };

  const handleSquareClick = (row: number, col: number) => {
    if (disabled) return;
    const square = toAlgebraic(row, col);
    const piece = board[row][col];

    // 1. If same square clicked, deselect
    if (selectedSquare === square) {
      setSelectedSquare(null);
      setValidMoves([]);
      return;
    }

    // 2. If clicking another of our own pieces, select THAT piece instead
    if (
      piece &&
      piece.color === turn &&
      (!myColor || piece.color === myColor)
    ) {
      setSelectedSquare(square);
      const moves = chess.moves({ square: square as Square, verbose: true });
      setValidMoves(moves.map((m: Move) => m.to));
      return;
    }

    // 3. If a piece was already selected, try to move to the clicked square
    if (selectedSquare) {
      onMove(selectedSquare, square);
      setSelectedSquare(null);
      setValidMoves([]);
    }
  };

  const isDark = (row: number, col: number) => (row + col) % 2 === 1;

  // Render board from white or black perspective
  const displayRows =
    myColor === "b"
      ? [0, 1, 2, 3, 4, 5, 6, 7].reverse()
      : [0, 1, 2, 3, 4, 5, 6, 7];
  const displayCols =
    myColor === "b"
      ? [0, 1, 2, 3, 4, 5, 6, 7].reverse()
      : [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <div className="relative aspect-square w-full max-w-[600px] bg-white/5 p-2 rounded-2xl border border-white/10 shadow-2xl backdrop-blur-md overflow-hidden mx-auto">
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full border-4 border-nexus-dark/50 rounded-lg overflow-hidden">
        {displayRows.map((row) =>
          displayCols.map((col) => {
            const square = toAlgebraic(row, col);
            const piece = board[row][col];
            const isSelected = selectedSquare === square;
            const isLastMove =
              lastMove && (lastMove.from === square || lastMove.to === square);
            const isCheck = checkSquare === square;

            return (
              <div
                key={square}
                onClick={() => handleSquareClick(row, col)}
                className={`
                  relative flex items-center justify-center cursor-pointer transition-all duration-300
                  ${isDark(row, col) ? "bg-[#B7C0D8]/10" : "bg-[#E8EDF9]/5"}
                  ${
                    isSelected
                      ? "ring-4 ring-inset ring-nexus-blue/60 z-10"
                      : ""
                  }
                  ${isLastMove ? "bg-nexus-blue/20" : ""}
                  ${isCheck ? "bg-red-500/30" : ""}
                  hover:bg-white/10
                `}
              >
                {/* Coordinates for edge squares */}
                {col === (myColor === "b" ? 7 : 0) && (
                  <span
                    className={`absolute top-0.5 left-0.5 text-[8px] font-bold uppercase tracking-widest ${
                      isDark(row, col) ? "text-white/30" : "text-white/20"
                    }`}
                  >
                    {8 - row}
                  </span>
                )}
                {row === (myColor === "b" ? 0 : 7) && (
                  <span
                    className={`absolute bottom-0.5 right-0.5 text-[8px] font-bold uppercase tracking-widest ${
                      isDark(row, col) ? "text-white/30" : "text-white/20"
                    }`}
                  >
                    {String.fromCharCode(97 + col)}
                  </span>
                )}

                <AnimatePresence>
                  {piece && (
                    <motion.div
                      layoutId={`${piece.color}${piece.type}-${row}-${col}`} // Simplified layoutId for pieces
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      className="w-[85%] h-[85%] z-20 pointer-events-none drop-shadow-2xl"
                    >
                      <img
                        src={PIECE_IMAGES[`${piece.color}${piece.type}`]}
                        alt={`${piece.color} ${piece.type}`}
                        className="w-full h-full object-contain"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Possible move indicator */}
                {validMoves.includes(square) && (
                  <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                    <div
                      className={`
                      w-3 h-3 rounded-full 
                      ${
                        piece
                          ? "border-4 border-white/20 bg-transparent"
                          : "bg-white/20"
                      }
                    `}
                    />
                  </div>
                )}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
