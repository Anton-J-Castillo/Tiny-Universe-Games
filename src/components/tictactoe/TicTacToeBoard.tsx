"use client";

import { motion } from "framer-motion";

export type BoardValue = "X" | "O" | null;

interface TicTacToeBoardProps {
  board: BoardValue[];
  onSquareClick: (index: number) => void;
  winningLine: number[] | null;
  disabled?: boolean;
}

export function TicTacToeBoard({
  board,
  onSquareClick,
  winningLine,
  disabled,
}: TicTacToeBoardProps) {
  return (
    <div className="grid grid-cols-3 grid-rows-3 gap-3 sm:gap-4 w-full max-w-[400px] aspect-square">
      {board.map((value, index) => {
        const isWinningSquare = winningLine?.includes(index);

        return (
          <button
            key={index}
            onClick={() => onSquareClick(index)}
            disabled={disabled || value !== null}
            className={`
              relative flex items-center justify-center rounded-2xl aspect-square
              bg-muted/10 border border-border text-4xl sm:text-5xl font-black
              transition-all duration-300 group
              ${!value && !disabled ? "hover:bg-muted/20 cursor-pointer" : ""}
              ${
                isWinningSquare
                  ? "ring-4 ring-nexus-accent/50 bg-foreground/10 shadow-[0_0_20px_rgba(0,240,255,0.2)]"
                  : ""
              }
            `}
          >
            {value === "X" && (
              <motion.svg
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-2/3 h-2/3 text-nexus-cyan drop-shadow-[0_0_8px_rgba(6,182,212,0.5)]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </motion.svg>
            )}
            {value === "O" && (
              <motion.svg
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-2/3 h-2/3 text-nexus-violet drop-shadow-[0_0_8px_rgba(124,58,237,0.5)]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
              >
                <circle cx="12" cy="12" r="9" />
              </motion.svg>
            )}
          </button>
        );
      })}
    </div>
  );
}
