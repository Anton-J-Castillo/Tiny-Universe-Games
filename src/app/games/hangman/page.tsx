import HangmanGame from "@/components/hangman/HangmanGame";
import Navbar from "@/components/Navbar";

export default function HangmanPage() {
  return (
    <main className="min-h-screen bg-nexus-dark">
      <Navbar />
      <div className="py-12 sm:py-20 lg:py-24">
        <HangmanGame />
      </div>
    </main>
  );
}
