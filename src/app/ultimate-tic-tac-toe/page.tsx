import UltimateTicTacToe from "@/components/ultimate-tic-tac-toe/UltimateTicTacToeGame";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ultimate Tic-Tac-Toe | Tiny Universe",
  description: "The 9x9 evolution of the classic. Conquer the multiverse!",
};

export default function UltimateTicTacToePage() {
  return <UltimateTicTacToe />;
}
