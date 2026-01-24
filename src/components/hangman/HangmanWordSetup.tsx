"use client";

import { useState } from "react";
import { motion } from "framer-motion";

interface HangmanWordSetupProps {
  onSet: (word: string, category: string) => void;
}

export function HangmanWordSetup({ onSet }: HangmanWordSetupProps) {
  const [word, setWord] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (word.length < 3) {
      setError("Word must be at least 3 characters");
      return;
    }
    if (!category) {
      setError("Please enter a category");
      return;
    }
    if (!/^[a-zA-Z\s]+$/.test(word)) {
      setError("Only letters and spaces allowed");
      return;
    }
    onSet(word.toUpperCase(), category.trim());
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center min-h-[70vh] gap-8"
    >
      <div className="bg-white/5 p-12 rounded-[3.5rem] border border-white/10 shadow-2xl backdrop-blur-3xl w-full max-w-lg border-b-nexus-violet/50 border-b-4">
        <h2 className="text-5xl font-black italic tracking-tighter text-nexus-violet uppercase mb-8 text-center ring-text decoration-nexus-violet">
          The Maker
        </h2>

        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-4">
              Enter Secret Word
            </label>
            <input
              autoFocus
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="e.g. CYBERSPACE"
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-4 text-xl font-bold text-white focus:border-nexus-violet outline-none transition-all placeholder:text-gray-700"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-4">
              Category
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Technology"
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-4 text-xl font-bold text-white focus:border-nexus-violet outline-none transition-all placeholder:text-gray-700"
            />
          </div>

          {error && (
            <p className="text-red-500 text-sm font-bold text-center animate-shake">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-5 bg-nexus-violet text-white font-black italic rounded-2xl text-xl uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all shadow-lg shadow-nexus-violet/20"
          >
            Deploy Word
          </button>
        </form>
      </div>
      <p className="text-gray-500 font-bold uppercase text-[10px] tracking-widest">
        You are the Maker. Set the trap for the Guesser.
      </p>
    </motion.div>
  );
}
