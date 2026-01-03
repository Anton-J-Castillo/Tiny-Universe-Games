"use client";

import { useCallback, useEffect, useState } from "react";
import { HangmanDrawing } from "./HangmanDrawing";
import { WordDisplay } from "./WordDisplay";
import { Keyboard } from "./Keyboard";
import Link from "next/link";
// import { ArrowLeft } from "lucide-react";

const WORDS = [
  "react",
  "nextjs",
  "typescript",
  "gamenexus",
  "developer",
  "interface",
  "component",
  "variable",
  "constant",
  "function",
  "frontend",
  "backend",
  "fullstack",
  "programming",
  "software",
];

export default function HangmanGame() {
  const [wordToGuess, setWordToGuess] = useState(() => {
    return WORDS[Math.floor(Math.random() * WORDS.length)];
  });

  const [guessedLetters, setGuessedLetters] = useState<string[]>([]);

  const incorrectLetters = guessedLetters.filter(
    (letter) => !wordToGuess.includes(letter)
  );

  const isLoser = incorrectLetters.length >= 6;
  const isWinner = wordToGuess
    .split("")
    .every((letter) => guessedLetters.includes(letter));

  const addGuessedLetter = useCallback(
    (letter: string) => {
      if (guessedLetters.includes(letter) || isLoser || isWinner) return;

      setGuessedLetters((current) => [...current, letter]);
    },
    [guessedLetters, isLoser, isWinner]
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const key = e.key;
      if (!key.match(/^[a-z]$/)) return;

      e.preventDefault();
      addGuessedLetter(key);
    };

    document.addEventListener("keypress", handler);

    return () => {
      document.removeEventListener("keypress", handler);
    };
  }, [guessedLetters, addGuessedLetter]); // Added dependencies to be safe, though strict mode might fire twice

  const resetGame = () => {
    setGuessedLetters([]);
    setWordToGuess(WORDS[Math.floor(Math.random() * WORDS.length)]);
  };

  return (
    <div className="flex flex-col gap-8 items-center max-w-4xl mx-auto w-full">
      <div className="w-full flex justify-between items-center">
        <Link
          href="/"
          className="flex items-center text-nexus-blue hover:text-nexus-cyan transition-colors"
        >
          <svg
            className="w-5 h-5 mr-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          Back to Hub
        </Link>
        <div className="text-xl font-bold">
          {isWinner && (
            <span className="text-green-500 animate-bounce">You Won!</span>
          )}
          {isLoser && (
            <span className="text-red-500 animate-pulse">Game Over</span>
          )}
          {!isWinner && !isLoser && (
            <span className="text-gray-400">Guess the word</span>
          )}
        </div>
        <button
          onClick={resetGame}
          className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm transition-colors"
        >
          New Game
        </button>
      </div>

      <div className="bg-nexus-dark/50 p-8 rounded-3xl border border-white/5 flex flex-col items-center gap-8 w-full shadow-2xl">
        <HangmanDrawing numberOfGuesses={incorrectLetters.length} />
        <WordDisplay
          reveal={isLoser}
          wordToGuess={wordToGuess}
          guessedLetters={guessedLetters}
        />
      </div>

      <div className="w-full">
        <Keyboard
          disabled={isWinner || isLoser}
          activeLetters={guessedLetters.filter((letter) =>
            wordToGuess.includes(letter)
          )}
          inactiveLetters={incorrectLetters}
          addGuessedLetter={addGuessedLetter}
        />
      </div>
    </div>
  );
}
