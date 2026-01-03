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
    <div className="flex flex-wrap justify-center gap-x-2 gap-y-4 max-w-full p-2 sm:p-4">
      {wordToGuess.split(" ").map((wordPart, wordIndex) => (
        <div key={wordIndex} className="flex gap-1 sm:gap-2 flex-nowrap">
          {wordPart.split("").map((letter, index) => (
            <span
              key={index}
              className={`border-b-2 sm:border-b-4 min-w-[20px] sm:min-w-[50px] w-8 sm:w-12 h-10 sm:h-16 text-center flex items-center justify-center border-white ${
                wordToGuess.length > 12
                  ? "text-xl sm:text-3xl"
                  : "text-2xl sm:text-4xl"
              } font-bold font-mono uppercase text-white`}
            >
              <span
                className={`${
                  guessedLetters.includes(letter) || reveal
                    ? "visible"
                    : "invisible"
                } ${
                  !guessedLetters.includes(letter) && reveal
                    ? "text-red-500"
                    : ""
                }`}
              >
                {letter}
              </span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
