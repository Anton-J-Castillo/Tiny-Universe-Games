import GameCard from "@/components/GameCard";

export default function Home() {
  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-16 text-center">
        <h1 className="mb-4 bg-linear-to-r from-nexus-cyan via-nexus-blue to-nexus-violet bg-clip-text text-5xl font-extrabold text-transparent sm:text-6xl md:text-7xl animate-pulse-slow">
          Welcome to GameNexus
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-gray-400 sm:text-x">
          Your portal to immersive web-based gaming experiences. Dive in and
          start playing instantly.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <GameCard
          title="Hangman"
          description="The classic word-guessing game. Save the stick figure by guessing the hidden word before it's too late!"
          href="/games/hangman"
          gradient="bg-linear-to-br from-orange-500 to-red-600"
          image="/HangmanIcon.png"
        />

        <GameCard
          title="Tic-Tac-Toe"
          description="Play the classic 3x3 grid game against a smart CPU or challenge other players online in real-time."
          href="/games/tictactoe"
          gradient="bg-linear-to-br from-nexus-cyan to-nexus-blue"
          image="/TicTacToe.png"
        />

        {/* Placeholder for future games */}
        <div className="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-white/10 bg-white/5 p-6 text-center text-gray-500 transition-colors hover:border-white/20 hover:bg-white/10">
          <div className="mb-4 rounded-full bg-white/5 p-4">
            <svg
              className="h-8 w-8"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6v6m0 0v6m0-6h6m-6 0H6"
              />
            </svg>
          </div>
          <h3 className="text-xl font-bold">More Coming Soon</h3>
          <p className="text-sm">Stay tuned for updates!</p>
        </div>
      </div>
    </div>
  );
}
