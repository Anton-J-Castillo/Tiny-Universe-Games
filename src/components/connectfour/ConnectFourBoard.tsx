"use client";

import { Board, ROWS, COLS } from "@/lib/connectfour/logic";
import { motion } from "framer-motion";

interface ConnectFourBoardProps {
  board: Board;
  onColumnClick: (col: number) => void;
  disabled?: boolean;
}

export function ConnectFourBoard({
  board,
  onColumnClick,
  disabled,
}: ConnectFourBoardProps) {
  return (
    <div className="relative bg-nexus-blue/20 p-2 sm:p-4 rounded-2xl border-4 border-nexus-blue/40 shadow-2xl overflow-hidden">
      {/* The Board Grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-3 relative z-10">
        {Array.from({ length: COLS }).map((_, colIndex) => (
          <button
            key={colIndex}
            onClick={() => onColumnClick(colIndex)}
            disabled={disabled}
            className="group flex flex-col gap-1 sm:gap-3 focus:outline-none"
          >
            {Array.from({ length: ROWS }).map((_, rowIndex) => {
              const cell = board[rowIndex][colIndex];
              return (
                <div
                  key={`${rowIndex}-${colIndex}`}
                  className="w-8 h-8 sm:w-12 sm:h-12 md:w-16 md:h-16 rounded-full bg-black/40 border-2 border-foreground/10 flex items-center justify-center relative overflow-hidden shadow-inner"
                >
                  {/* Decorative slot shadow */}
                  <div className="absolute inset-0 shadow-[inset_0_2px_4px_rgba(0,0,0,0.3)] rounded-full" />

                  {cell && (
                    <motion.div
                      initial={{ y: -400 }}
                      animate={{ y: 0 }}
                      transition={{
                        type: "spring",
                        damping: 15,
                        stiffness: 100,
                      }}
                      className={`w-[85%] h-[85%] rounded-full shadow-lg ${
                        cell === "R"
                          ? "bg-linear-to-br from-red-400 to-red-600 border-2 border-red-300/30"
                          : "bg-linear-to-br from-yellow-300 to-yellow-500 border-2 border-yellow-200/30"
                      }`}
                    >
                      {/* Shine effect */}
                      <div className="absolute top-1 left-1 w-1/3 h-1/3 bg-white/20 rounded-full blur-[1px]" />
                    </motion.div>
                  )}

                  {/* Hover effect for top of column */}
                  {!cell && !disabled && (
                    <div className="absolute inset-0 bg-white/0 group-hover:bg-white/5 transition-colors rounded-full" />
                  )}
                </div>
              );
            })}
          </button>
        ))}
      </div>

      {/* Background decorations for a "machine" feel */}
      <div className="absolute inset-0 pointer-events-none opacity-20">
        <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-nexus-cyan to-transparent" />
        <div className="absolute bottom-0 left-0 w-full h-1 bg-linear-to-r from-transparent via-nexus-blue to-transparent" />
      </div>
    </div>
  );
}
