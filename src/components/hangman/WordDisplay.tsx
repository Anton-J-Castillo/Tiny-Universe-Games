type WordDisplayProps = {
  wordToGuess: string;
  guessedLetters: string[];
  reveal?: boolean;
};

export function WordDisplay({
  wordToGuess,
  guessedLetters,
  reveal = false,
}: WordDisplayProps) {
  return (
    <div className="flex gap-2 text-4xl font-bold font-mono uppercase text-white overflow-x-auto max-w-full p-4">
      {wordToGuess.split("").map((letter, index) => (
        <span
          key={index}
          className="border-b-[.1em] border-white min-w-[50px] text-center"
        >
          <span
            className={`${
              guessedLetters.includes(letter) || reveal
                ? "visible"
                : "invisible"
            } ${
              !guessedLetters.includes(letter) && reveal
                ? "text-red-500"
                : "text-white"
            }`}
          >
            {letter}
          </span>
        </span>
      ))}
    </div>
  );
}
