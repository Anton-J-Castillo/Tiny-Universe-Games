"use client";

import { motion } from "framer-motion";
import { X, Circle } from "lucide-react";
import {
  BigBoard,
  checkWinner,
  WinState,
} from "@/lib/ultimate-tic-tac-toe/logic";

interface UltimateBoardProps {
  board: BigBoard;
  onMove: (bigIdx: number, smallIdx: number) => void;
  activeSquare: number | null;
  disabled?: boolean;
}

export function UltimateBoard({
  board,
  onMove,
  activeSquare,
  disabled,
}: UltimateBoardProps) {
  const getBoardWinner = (bigIdx: number): WinState => {
    return checkWinner(board[bigIdx]);
  };

  return (
    <div className="grid grid-cols-3 gap-4 p-4 bg-white/5 rounded-[2rem] border border-white/10 shadow-2xl backdrop-blur-md aspect-square w-full mx-auto">
      {board.map((smallBoard, bigIdx) => {
        const winner = getBoardWinner(bigIdx);
        const isActive =
          !winner && (activeSquare === null || activeSquare === bigIdx);

        return (
          <div
            key={bigIdx}
            className={`
              relative grid grid-cols-3 gap-1.5 p-2 rounded-2xl border transition-all duration-500
              ${winner ? "bg-black/40 border-white/5" : "bg-black/20"}
              ${
                isActive && !disabled
                  ? "border-nexus-blue shadow-[0_0_20px_rgba(0,100,255,0.2)] scale-105 z-10"
                  : "border-white/10"
              }
            `}
          >
            {smallBoard.map((cell, smallIdx) => (
              <button
                key={smallIdx}
                disabled={disabled || !isActive || cell !== null}
                onClick={() => onMove(bigIdx, smallIdx)}
                className={`
                  aspect-square rounded-md flex items-center justify-center text-xl font-black transition-all
                  ${
                    cell === null && isActive && !disabled
                      ? "hover:bg-white/10 cursor-pointer"
                      : "cursor-default"
                  }
                  ${
                    cell === "X"
                      ? "text-nexus-blue drop-shadow-[0_0_8px_rgba(0,100,255,0.5)]"
                      : cell === "O"
                        ? "text-nexus-violet drop-shadow-[0_0_8px_rgba(168,85,247,0.5)]"
                        : ""
                  }
                `}
              >
                {cell && (
                  <motion.div
                    initial={{ scale: 0, rotate: -45, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    className="select-none"
                  >
                    {cell === "X" ? (
                      <X className="w-6 h-6 stroke-[4px]" />
                    ) : (
                      <Circle className="w-5 h-5 stroke-[4px]" />
                    )}
                  </motion.div>
                )}
              </button>
            ))}

            {/* Winner Overlay for Small Board */}
            {winner && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`
                  absolute inset-0 flex items-center justify-center rounded-2xl backdrop-blur-[2px] z-20 pointer-events-none
                  ${
                    winner === "X"
                      ? "bg-nexus-blue/10"
                      : winner === "O"
                        ? "bg-nexus-violet/10"
                        : "bg-white/5"
                  }
                `}
              >
                <div
                  className={`flex items-center justify-center p-4 rounded-full bg-black/20 ${
                    winner === "X"
                      ? "text-nexus-blue/80"
                      : winner === "O"
                        ? "text-nexus-violet/80"
                        : "text-gray-500/50"
                  }`}
                >
                  {winner === "X" ? (
                    <X className="w-16 h-16 stroke-[4px]" />
                  ) : winner === "O" ? (
                    <Circle className="w-14 h-14 stroke-[4px]" />
                  ) : (
                    <span className="text-4xl font-black">=</span>
                  )}
                </div>
              </motion.div>
            )}
          </div>
        );
      })}
    </div>
  );
}
