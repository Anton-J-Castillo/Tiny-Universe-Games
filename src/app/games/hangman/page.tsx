import HangmanGame from "@/components/hangman/HangmanGame";

export default function HangmanPage() {
  return (
    <div className="container mx-auto px-4 py-8 flex flex-col items-center min-h-[calc(100vh-4rem)]">
      <HangmanGame />
    </div>
  );
}
