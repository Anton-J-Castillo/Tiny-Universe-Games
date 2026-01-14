"use client";

import { useState, useEffect } from "react";
import { GradeLevel } from "./MathProblemGenerator";
import CharacterSelection from "./CharacterSelection";
import CombatSystem from "./CombatSystem";

export type GameMode = "CPU" | "Online" | null;
export type Character = "Warrior" | "Archer" | null;

export interface GameState {
  mode: GameMode;
  grade: GradeLevel;
  character: Character;
  opponentCharacter: Character;
  isGameOver: boolean;
  winner: "Player" | "Opponent" | null;
}

export default function MathArenaGame() {
  const [gameState, setGameState] = useState<GameState>({
    mode: null,
    grade: "5",
    character: null,
    opponentCharacter: null,
    isGameOver: false,
    winner: null,
  });

  const [searching, setSearching] = useState(false);

  const startCPUGame = (character: Character) => {
    setGameState((prev) => ({
      ...prev,
      character,
      opponentCharacter: Math.random() > 0.5 ? "Warrior" : "Archer",
      isGameOver: false,
      winner: null,
    }));
  };

  const startOnlineMatchmaking = (character: Character) => {
    setSearching(true);
    // Simulate matchmaking
    setTimeout(() => {
      setSearching(false);
      setGameState((prev) => ({
        ...prev,
        character,
        opponentCharacter: Math.random() > 0.5 ? "Warrior" : "Archer",
        isGameOver: false,
        winner: null,
      }));
    }, 2000);
  };

  if (!gameState.mode) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center">
        <h1 className="text-6xl font-black mb-8 bg-linear-to-r from-indigo-400 via-purple-500 to-pink-500 bg-clip-text text-transparent">
          MATH ARENA
        </h1>
        <p className="text-gray-400 mb-12 text-xl">
          Choose your battle mode and grade level to begin.
        </p>

        <div className="grid md:grid-cols-2 gap-8 max-w-2xl mx-auto">
          <button
            onClick={() => setGameState((prev) => ({ ...prev, mode: "CPU" }))}
            className="group relative p-8 rounded-3xl bg-neutral-900 border-2 border-neutral-800 hover:border-indigo-500 transition-all duration-300 overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-br from-indigo-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <h3 className="text-2xl font-bold mb-2">VS CPU</h3>
            <p className="text-gray-500">
              Practice your skills against a smart opponent.
            </p>
          </button>

          <button
            onClick={() =>
              setGameState((prev) => ({ ...prev, mode: "Online" }))
            }
            className="group relative p-8 rounded-3xl bg-neutral-900 border-2 border-neutral-800 hover:border-purple-500 transition-all duration-300 overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-br from-purple-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <h3 className="text-2xl font-bold mb-2">Online Battle</h3>
            <p className="text-gray-500">
              Match against players in your grade level.
            </p>
          </button>
        </div>

        <div className="mt-12 max-w-xs mx-auto">
          <label className="block text-sm font-medium text-gray-400 mb-2">
            Your Grade Level
          </label>
          <select
            value={gameState.grade}
            onChange={(e) =>
              setGameState((prev) => ({
                ...prev,
                grade: e.target.value as GradeLevel,
              }))
            }
            className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            <option value="K">Kindergarten</option>
            <option value="1">1st Grade</option>
            <option value="2">2nd Grade</option>
            <option value="3">3rd Grade</option>
            <option value="4">4th Grade</option>
            <option value="5">5th Grade</option>
            <option value="6">6th Grade</option>
            <option value="7">7th Grade</option>
            <option value="8">8th Grade</option>
            <option value="9-12">High School (9-12)</option>
            <option value="College+">College+ / Any</option>
          </select>
        </div>
      </div>
    );
  }

  if (!gameState.character) {
    return (
      <CharacterSelection
        onSelect={(char) => {
          if (gameState.mode === "CPU") startCPUGame(char);
          else startOnlineMatchmaking(char);
        }}
        onBack={() => setGameState((prev) => ({ ...prev, mode: null }))}
        searching={searching}
      />
    );
  }

  return (
    <CombatSystem
      gameState={gameState}
      onEndGame={(winner) =>
        setGameState((prev) => ({ ...prev, isGameOver: true, winner }))
      }
      onQuit={() =>
        setGameState({
          mode: null,
          grade: "5",
          character: null,
          opponentCharacter: null,
          isGameOver: false,
          winner: null,
        })
      }
    />
  );
}
