import TicTacToeGame from "@/components/tictactoe/TicTacToeGame";

export const metadata = {
  title: "Tic-Tac-Toe - Tiny Universe Games",
  description: "Play Tic-Tac-Toe against the CPU or other players online.",
};

export default function TicTacToePage() {
  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <TicTacToeGame />
    </div>
  );
}
