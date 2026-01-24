import UltimateTicTacToe from "@/components/ultimate-tic-tac-toe/UltimateTicTacToeGame";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ultimate Tic-Tac-Toe | Tiny Universe",
  description: "The 9x9 evolution of the classic. Conquer the multiverse!",
};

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
