"use client";

import { useState } from "react";
import { Car } from "./CarModels";
import ModeSelection from "./ModeSelection";
import CarShop from "./CarShop";
import DifficultySelection from "./DifficultySelection";
import CarSelection from "./CarSelection";
import RacingGame from "./RacingGame";

type GameState =
  | "menu"
  | "shop"
  | "difficulty"
  | "carSelect"
  | "racing"
  | "results";

interface ResultsData {
  placement: number;
  coinsEarned: number;
}

export default function KnowledgeRacingGame() {
  const [gameState, setGameState] = useState<GameState>("menu");
  const [selectedMode, setSelectedMode] = useState<
    "cpu" | "versus" | "race" | null
  >(null);
  const [difficulty, setDifficulty] = useState<"easy" | "normal" | "hard">(
    "normal",
  );
  const [selectedCar, setSelectedCar] = useState<Car | null>(null);
  const [results, setResults] = useState<ResultsData | null>(null);

  const handleModeSelect = (mode: "cpu" | "versus" | "race") => {
    setSelectedMode(mode);
    if (mode === "cpu") {
      setGameState("difficulty");
    } else {
      setGameState("carSelect");
    }
  };

  const handleDifficultySelect = (diff: "easy" | "normal" | "hard") => {
    setDifficulty(diff);
    setGameState("carSelect");
  };

  const handleCarSelect = (car: Car) => {
    setSelectedCar(car);
    setGameState("racing");
  };

  const handleRaceFinish = (placement: number, coinsEarned: number) => {
    setResults({ placement, coinsEarned });
    setGameState("results");
  };

  const handlePlayAgain = () => {
    setResults(null);
    setSelectedCar(null);
    setSelectedMode(null);
    setGameState("menu");
  };

  if (gameState === "menu") {
    return (
      <ModeSelection
        onSelectMode={handleModeSelect}
        onShop={() => setGameState("shop")}
        onBack={() => (window.location.href = "/")}
      />
    );
  }

  if (gameState === "shop") {
    return <CarShop onBack={() => setGameState("menu")} />;
  }

  if (gameState === "difficulty") {
    return (
      <DifficultySelection
        onSelect={handleDifficultySelect}
        onBack={() => setGameState("menu")}
      />
    );
  }

  if (gameState === "carSelect" && selectedMode) {
    return (
      <CarSelection
        onSelect={handleCarSelect}
        onBack={() => setGameState("menu")}
      />
    );
  }

  if (gameState === "racing" && selectedMode && selectedCar) {
    return (
      <RacingGame
        mode={selectedMode}
        playerCar={selectedCar}
        difficulty={difficulty}
        onFinish={handleRaceFinish}
        onQuit={() => setGameState("menu")}
      />
    );
  }

  if (gameState === "results" && results) {
    const medals = ["🥇", "🥈", "🥉"];
    const medal = medals[results.placement - 1] || "🏁";

    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-4 bg-background text-foreground">
        <div className="max-w-2xl w-full bg-card rounded-3xl border-4 border-border p-12 text-center shadow-xl">
          <div className="text-9xl mb-6">{medal}</div>
          <h2 className="text-5xl font-black mb-4">
            {results.placement === 1
              ? "VICTORY!"
              : results.placement <= 3
                ? "PODIUM FINISH!"
                : "RACE COMPLETE!"}
          </h2>
          <div className="text-3xl text-muted-foreground mb-8">
            {results.placement}
            {results.placement === 1
              ? "st"
              : results.placement === 2
                ? "nd"
                : results.placement === 3
                  ? "rd"
                  : "th"}{" "}
            Place
          </div>

          <div className="bg-linear-to-r from-yellow-500 to-orange-500 text-black rounded-2xl p-6 mb-8">
            <div className="text-xl font-bold mb-2">Coins Earned</div>
            <div className="text-5xl font-black">+{results.coinsEarned} 💰</div>
          </div>

          <div className="flex gap-4 justify-center">
            <button
              onClick={handlePlayAgain}
              className="bg-kid-purple hover:scale-105 px-8 py-4 rounded-xl font-black text-white text-lg transition-all shadow-lg"
            >
              Play Again
            </button>
            <button
              onClick={() => setGameState("shop")}
              className="bg-linear-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 text-black px-8 py-4 rounded-xl font-bold text-lg transition-colors"
            >
              Visit Shop
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
