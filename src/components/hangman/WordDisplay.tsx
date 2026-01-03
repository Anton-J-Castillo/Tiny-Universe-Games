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
    <div className="flex gap-2 text-4xl font-bold font-mono uppercase text-white overflow-x-auto max-w-full p-4 flex-wrap justify-center">
      {wordToGuess.split("").map((letter, index) => {
        if (letter === " ") {
          return <span key={index} className="min-w-[30px]" />;
        }

        return (
          <span
            key={index}
            className={`border-b-[.1em] min-w-[50px] text-center flex items-center justify-center border-white text-white`}
          >
            <span
              className={`${
                guessedLetters.includes(letter) || reveal
                  ? "visible"
                  : "invisible"
              } ${
                !guessedLetters.includes(letter) && reveal ? "text-red-500" : ""
              }`}
            >
              {letter}
            </span>
          </span>
        );
      })}
    </div>
  );
}
