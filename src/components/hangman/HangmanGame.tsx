"use client";

import { useCallback, useEffect, useState } from "react";
import { HangmanDrawing } from "./HangmanDrawing";
import { WordDisplay } from "./WordDisplay";
import { Keyboard } from "./Keyboard";
import Link from "next/link";
// import { ArrowLeft } from "lucide-react";

type WordItem = {
  word: string;
  category: string;
};

const WORDS: WordItem[] = [
  // Roblox Games
  { word: "adopt me", category: "Roblox Game" },
  { word: "brookhaven", category: "Roblox Game" },
  { word: "bloxburg", category: "Roblox Game" },
  { word: "jailbreak", category: "Roblox Game" },
  { word: "murder mystery", category: "Roblox Game" },
  { word: "royale high", category: "Roblox Game" },
  { word: "piggy", category: "Roblox Game" },
  { word: "meepcity", category: "Roblox Game" },
  { word: "bedwars", category: "Roblox Game" },
  { word: "pet simulator", category: "Roblox Game" },

  // Video Games
  { word: "minecraft", category: "Video Game" },
  { word: "fortnite", category: "Video Game" },
  { word: "grand theft auto", category: "Video Game" },
  { word: "call of duty", category: "Video Game" },
  { word: "super mario", category: "Video Game" },
  { word: "zelda", category: "Video Game" },
  { word: "among us", category: "Video Game" },
  { word: "league of legends", category: "Video Game" },
  { word: "valorant", category: "Video Game" },
  { word: "overwatch", category: "Video Game" },

  // Sports
  { word: "basketball", category: "Sport" },
  { word: "soccer", category: "Sport" },
  { word: "football", category: "Sport" },
  { word: "baseball", category: "Sport" },
  { word: "tennis", category: "Sport" },
  { word: "volleyball", category: "Sport" },
  { word: "hockey", category: "Sport" },
  { word: "cricket", category: "Sport" },
  { word: "rugby", category: "Sport" },
  { word: "golf", category: "Sport" },

  // Complex Words (Renamed)
  { word: "extraordinary", category: "Complex Word" },
  { word: "phenomenon", category: "Complex Word" },
  { word: "revolutionary", category: "Complex Word" },
  { word: "misunderstanding", category: "Complex Word" },
  { word: "communication", category: "Complex Word" },
  { word: "unbelievable", category: "Complex Word" },
  { word: "architecture", category: "Complex Word" },
  { word: "transportation", category: "Complex Word" },
  { word: "intelligence", category: "Complex Word" },
  { word: "development", category: "Complex Word" },

  // Fruits
  { word: "pomegranate", category: "Fruit" },
  { word: "dragonfruit", category: "Fruit" },
  { word: "strawberry", category: "Fruit" },
  { word: "watermelon", category: "Fruit" },
  { word: "pineapple", category: "Fruit" },
  { word: "blueberry", category: "Fruit" },
  { word: "raspberry", category: "Fruit" },
  { word: "avocado", category: "Fruit" },
  { word: "coconut", category: "Fruit" },
  { word: "mango", category: "Fruit" },

  // Dishes
  { word: "spaghetti carbonara", category: "Dish" },
  { word: "beef wellington", category: "Dish" },
  { word: "sushi roll", category: "Dish" },
  { word: "fish and chips", category: "Dish" },
  { word: "chicken curry", category: "Dish" },
  { word: "hamburger", category: "Dish" },
  { word: "pizza margherita", category: "Dish" },
  { word: "lasagna", category: "Dish" },
  { word: "caesar salad", category: "Dish" },
  { word: "tacos", category: "Dish" },

  // Board Games
  { word: "monopoly", category: "Board Game" },
  { word: "scrabble", category: "Board Game" },
  { word: "catan", category: "Board Game" },
  { word: "chess", category: "Board Game" },
  { word: "checkers", category: "Board Game" },
  { word: "battleship", category: "Board Game" },
  { word: "clue", category: "Board Game" },
  { word: "risk", category: "Board Game" },
  { word: "ticket to ride", category: "Board Game" },
  { word: "candy land", category: "Board Game" },

  // NBA Teams
  { word: "lakers", category: "NBA Team" },
  { word: "warriors", category: "NBA Team" },
  { word: "bulls", category: "NBA Team" },
  { word: "celtics", category: "NBA Team" },
  { word: "heat", category: "NBA Team" },
  { word: "knicks", category: "NBA Team" },
  { word: "nets", category: "NBA Team" },
  { word: "bucks", category: "NBA Team" },
  { word: "suns", category: "NBA Team" },
  { word: "jazz", category: "NBA Team" },

  // Car Brands
  { word: "lamborghini", category: "Car Brand" },
  { word: "ferrari", category: "Car Brand" },
  { word: "porsche", category: "Car Brand" },
  { word: "mercedes benz", category: "Car Brand" },
  { word: "bmw", category: "Car Brand" },
  { word: "audi", category: "Car Brand" },
  { word: "toyota", category: "Car Brand" },
  { word: "honda", category: "Car Brand" },
  { word: "ford", category: "Car Brand" },
  { word: "chevrolet", category: "Car Brand" },

  // Companies
  { word: "microsoft", category: "Company" },
  { word: "google", category: "Company" },
  { word: "apple", category: "Company" },
  { word: "amazon", category: "Company" },
  { word: "facebook", category: "Company" },
  { word: "netflix", category: "Company" },
  { word: "disney", category: "Company" },
  { word: "tesla", category: "Company" },
  { word: "cocacola", category: "Company" },
  { word: "nike", category: "Company" },

  // Long Words (Super Long)
  { word: "pneumoultramicroscopicosilicovolcaniosis", category: "Long Word" },
  { word: "supercalifragilisticexpialidocious", category: "Long Word" },
  { word: "antidisestablishmentarianism", category: "Long Word" },
  { word: "hippopotomonstrosesquippedaliophobia", category: "Long Word" },
  { word: "floccinaucinihilipilification", category: "Long Word" },
  { word: "incomprehensibilities", category: "Long Word" },
];

export default function HangmanGame() {
  const [currentWord, setCurrentWord] = useState<WordItem>(() => {
    return WORDS[Math.floor(Math.random() * WORDS.length)];
  });

  const [guessedLetters, setGuessedLetters] = useState<string[]>([]);

  const incorrectLetters = guessedLetters.filter(
    (letter) => !currentWord.word.includes(letter)
  );

  const isLoser = incorrectLetters.length >= 6;
  const isWinner = currentWord.word
    .split("")
    .every((letter) => letter === " " || guessedLetters.includes(letter));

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
  }, [guessedLetters, addGuessedLetter]);

  const resetGame = () => {
    setGuessedLetters([]);
    setCurrentWord(WORDS[Math.floor(Math.random() * WORDS.length)]);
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
      </div>

      <div className="bg-nexus-dark/50 p-4 sm:p-8 rounded-3xl border border-white/5 flex flex-col items-center gap-8 w-full shadow-2xl relative overflow-hidden">
        {/* Result Popup Overlay */}
        {(isWinner || isLoser) && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 backdrop-blur-md p-6 text-center animate-in fade-in duration-300">
            <h2
              className={`text-4xl sm:text-6xl font-black mb-4 ${
                isWinner ? "text-green-500" : "text-red-500"
              }`}
            >
              {isWinner ? "VICTORY!" : "GAME OVER"}
            </h2>

            {isLoser && (
              <div className="mb-8">
                <p className="text-gray-400 mb-2">The word was:</p>
                <p className="text-2xl sm:text-3xl font-mono font-bold text-white uppercase tracking-wider">
                  {currentWord.word}
                </p>
              </div>
            )}

            <button
              onClick={resetGame}
              className="px-8 py-3 bg-white text-black font-bold rounded-lg hover:scale-105 transition-transform"
            >
              Play Again
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2 w-full justify-between sm:absolute sm:top-4 sm:left-6 sm:w-auto sm:justify-start z-10">
          <div className="text-nexus-cyan text-xs sm:text-sm font-semibold tracking-wider uppercase border border-nexus-cyan/30 px-2 py-1 sm:px-3 sm:py-1 rounded-full bg-nexus-cyan/10">
            {currentWord.category}
          </div>
          <div className="text-nexus-cyan text-xs sm:text-sm font-semibold tracking-wider uppercase border border-nexus-cyan/30 px-2 py-1 sm:px-3 sm:py-1 rounded-full bg-nexus-cyan/10">
            {currentWord.word.replace(/ /g, "").length} Letters
          </div>
        </div>

        {/* Visual Guesses Counter (Absolute top-right on desktop, normal flow/hidden on mobile if needed, but let's keep it visible) */}
        {/* Actually, let's put it top-right absolutely positioned to match the badges on left */}
        <div className="flex gap-1 sm:absolute sm:top-4 sm:right-6 z-10 mt-2 sm:mt-0 self-end sm:self-auto">
          {Array.from({ length: 6 }).map((_, i) => (
            <span
              key={i}
              className={`text-2xl font-bold font-mono ${
                i < incorrectLetters.length ? "text-red-500" : "text-white/20"
              }`}
            >
              X
            </span>
          ))}
        </div>

        <div className="scale-75 sm:scale-100 origin-top transform-gpu mt-4 sm:mt-0">
          <HangmanDrawing numberOfGuesses={incorrectLetters.length} />
        </div>

        <WordDisplay
          reveal={isLoser}
          wordToGuess={currentWord.word}
          guessedLetters={guessedLetters}
        />
      </div>

      <div className="w-full">
        <Keyboard
          disabled={isWinner || isLoser}
          activeLetters={guessedLetters.filter((letter) =>
            currentWord.word.includes(letter)
          )}
          inactiveLetters={incorrectLetters}
          addGuessedLetter={addGuessedLetter}
        />
      </div>
    </div>
  );
}
