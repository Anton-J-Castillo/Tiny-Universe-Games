"use client";

import { Character } from "./MathArenaGame";

interface Props {
  onSelect: (char: Character) => void;
  onBack: () => void;
  searching: boolean;
}

export default function CharacterSelection({
  onSelect,
  onBack,
  searching,
}: Props) {
  if (searching) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-8" />
        <h2 className="text-3xl font-bold animate-pulse">
          Finding Opponent...
        </h2>
        <p className="text-gray-500 mt-4">
          Matching you with someone in your grade level.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-12 px-4">
      <button
        onClick={onBack}
        className="mb-8 text-gray-500 hover:text-white transition-colors flex items-center gap-2"
      >
        ← Back to Modes
      </button>

      <h2 className="text-4xl font-black text-center mb-12">
        CHOOSE YOUR HERO
      </h2>

      <div className="grid md:grid-cols-2 gap-12 max-w-4xl mx-auto">
        {/* Warrior */}
        <div className="group bg-neutral-900 rounded-3xl overflow-hidden border-2 border-neutral-800 hover:border-indigo-500 transition-all duration-300">
          <div className="aspect-square relative bg-neutral-800">
            <img
              src="/MathArenaWarrior.png"
              alt="Warrior"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-8">
            <h3 className="text-3xl font-bold mb-2">WARRIOR</h3>
            <div className="flex gap-2 mb-4">
              <span className="bg-indigo-500 text-[10px] font-bold px-2 py-1 rounded">
                BALANCED
              </span>
              <span className="bg-neutral-800 text-[10px] font-bold px-2 py-1 rounded text-gray-400">
                HIGH DEFENSE
              </span>
            </div>
            <p className="text-gray-400 mb-8">
              A sturdy fighter with reliable damage and high endurance. Perfect
              for long battles.
            </p>
            <button
              onClick={() => onSelect("Warrior")}
              className="w-full py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold transition-colors"
            >
              SELECT WARRIOR
            </button>
          </div>
        </div>

        {/* Archer */}
        <div className="group bg-neutral-900 rounded-3xl overflow-hidden border-2 border-neutral-800 hover:border-emerald-500 transition-all duration-300">
          <div className="aspect-square relative bg-neutral-800">
            <img
              src="/MathArenaArcher.png"
              alt="Archer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-8">
            <h3 className="text-3xl font-bold mb-2 text-emerald-400">ARCHER</h3>
            <div className="flex gap-2 mb-4">
              <span className="bg-emerald-500 text-[10px] font-bold px-2 py-1 rounded">
                GLASS CANNON
              </span>
              <span className="bg-neutral-800 text-[10px] font-bold px-2 py-1 rounded text-gray-400">
                HIGH DAMAGE
              </span>
            </div>
            <p className="text-gray-400 mb-8">
              Swift and deadly. Deals massive damage but has lower health. Risky
              but rewarding.
            </p>
            <button
              onClick={() => onSelect("Archer")}
              className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold transition-colors"
            >
              SELECT ARCHER
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
