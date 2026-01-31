"use client";

import { useState, useEffect } from "react";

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
  const [maxChars, setMaxChars] = useState(10);

  useEffect(() => {
    const updateLimit = () => {
      setMaxChars(window.innerWidth < 640 ? 8 : 10);
    };

    updateLimit();
    window.addEventListener("resize", updateLimit);
    return () => window.removeEventListener("resize", updateLimit);
  }, []);

  return (
    <div className="flex flex-col items-center gap-y-4 max-w-full p-2 sm:p-4">
      {(() => {
        const words = wordToGuess.split(" ");
        const lines: string[] = [];
        let currentLine = "";

        words.forEach((word) => {
          // If the word itself is longer than maxChars, we must break it strictly
          if (word.length > maxChars) {
            if (currentLine) {
              lines.push(currentLine);
              currentLine = "";
            }
            const regex = new RegExp(`.{1,${maxChars}}`, "g");
            const chunks = word.match(regex) || [];
            chunks.forEach((chunk, i) => {
              if (i < chunks.length - 1) {
                lines.push(chunk);
              } else {
                currentLine = chunk;
              }
            });
            return;
          }

          const spacePrefix = currentLine.length > 0 ? " " : "";
          if (
            currentLine.length + spacePrefix.length + word.length <=
            maxChars
          ) {
            currentLine += spacePrefix + word;
          } else {
            lines.push(currentLine);
            currentLine = word;
          }
        });

        if (currentLine) lines.push(currentLine);

        return lines.map((line, chunkIndex) => (
          <div
            key={chunkIndex}
            className="flex gap-1 sm:gap-2 flex-nowrap justify-center"
          >
            {line.split("").map((letter, letterIndex) => (
              <span
                key={letterIndex}
                className={`${
                  letter === " " ? "mx-2 sm:mx-4" : "border-b-2 sm:border-b-4"
                } min-w-[20px] sm:min-w-[50px] w-8 sm:w-12 h-10 sm:h-16 text-center flex items-center justify-center border-foreground/20 font-bold font-mono uppercase text-foreground text-2xl sm:text-4xl`}
              >
                <span
                  className={`${
                    guessedLetters.some(
                      (l) => l.toLowerCase() === letter.toLowerCase(),
                    ) || reveal
                      ? "visible"
                      : "invisible"
                  } ${
                    !guessedLetters.some(
                      (l) => l.toLowerCase() === letter.toLowerCase(),
                    ) && reveal
                      ? "text-red-500"
                      : ""
                  }`}
                >
                  {letter}
                </span>
              </span>
            ))}
          </div>
        ));
      })()}
    </div>
  );
}
