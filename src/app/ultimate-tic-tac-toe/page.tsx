"use client";

import UltimateTicTacToe from "@/components/ultimate-tic-tac-toe/UltimateTicTacToe";

export default function UltimateTicTacToePage() {
  return (
    <main className="min-h-screen bg-nexus-dark relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-nexus-blue/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-nexus-violet/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 w-full">
        <UltimateTicTacToe />
      </div>
    </main>
  );
}
