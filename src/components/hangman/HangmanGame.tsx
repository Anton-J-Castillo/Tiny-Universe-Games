"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import { getRandomWord } from "@/lib/hangman/logic";
import { HangmanDrawing } from "./HangmanDrawing";
import { WordDisplay } from "./WordDisplay";
import { Keyboard } from "./Keyboard";
import { motion, AnimatePresence } from "framer-motion";
import { HangmanWordSetup } from "./HangmanWordSetup";

type GameMode = "SOLO" | "ONLINE" | null;
const MAX_MISTAKES = 6;

interface HangmanRoomState extends Record<string, unknown> {
  word: string;
  category: string;
  guessedLetters: string[];
  makerId: string;
  guesserId: string;
  status: "LOBBY" | "PLAYING" | "FINISHED";
  scores: Record<string, number>;
}

import { getPersistentGuestId } from "@/lib/multiplayer/identity";

export default function HangmanGame() {
  const { user } = useAuth();
  const [userId] = useState(() => user?.id || getPersistentGuestId());
  const username = useMemo(() => {
    return (
      user?.user_metadata?.username ||
      user?.email?.split("@")[0] ||
      `Guest ${userId.split("-").pop()?.substring(0, 4).toUpperCase()}`
    );
  }, [user, userId]);

  const [mode, setMode] = useState<GameMode>(null);

  // Local State
  const [soloWord, setSoloWord] = useState("");
  const [soloCategory, setSoloCategory] = useState("Unknown");
  const [soloGuessed, setSoloGuessed] = useState<string[]>([]);
  const [soloStatus, setSoloStatus] = useState<"PLAYING" | "WON" | "LOST">(
    "PLAYING",
  );

  // Multiplayer State
  const {
    room: dbRoom,
    players: dbPlayers,
    findOrCreateMatch,
    updateRoomState,
    updateRoomStatus,
  } = useSupabaseGame<HangmanRoomState, Record<string, unknown>>(
    "hangman",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);

  // Derived
  const isSolo = mode === "SOLO";
  const opponent = useMemo(() => {
    if (mode !== "ONLINE") return null;
    return dbPlayers.find((p) => p.user_id !== userId) || null;
  }, [mode, dbPlayers, userId]);

  const currentWord = useMemo(
    () => (isSolo ? soloWord : dbRoom?.state?.word || ""),
    [isSolo, soloWord, dbRoom?.state?.word],
  );
  const currentCategory = useMemo(
    () => (isSolo ? soloCategory : dbRoom?.state?.category || "Unknown"),
    [isSolo, soloCategory, dbRoom?.state?.category],
  );
  const guessedLetters = useMemo(
    () => (isSolo ? soloGuessed : dbRoom?.state?.guessedLetters || []),
    [isSolo, soloGuessed, dbRoom?.state?.guessedLetters],
  );

  const isMaker = useMemo(() => {
    if (isSolo) return false;
    return dbRoom?.state?.makerId === userId;
  }, [isSolo, dbRoom?.state?.makerId, userId]);

  const incorrectLetters = guessedLetters.filter(
    (l) => !currentWord.toLowerCase().includes(l.toLowerCase()),
  );
  const isWinner =
    currentWord &&
    currentWord
      .split("")
      .every(
        (l) =>
          l === " " ||
          guessedLetters.some((g) => g.toLowerCase() === l.toLowerCase()),
      );
  const isLoser = incorrectLetters.length >= MAX_MISTAKES;

  const phase = useMemo(() => {
    if (mode === "SOLO") return "PLAYING";
    if (!dbRoom || internalSearching) return "SEARCHING";
    if (dbPlayers.length < 2) return "SEARCHING";
    if (dbRoom.status === "FINISHED") return "RESULTS";
    if (!dbRoom.state?.word) return isMaker ? "SETUP" : "WAITING_FOR_WORD";
    return "PLAYING";
  }, [mode, dbRoom, internalSearching, dbPlayers.length, isMaker]);

  // Initial Solo Word
  const startSoloMission = useCallback(() => {
    const { word, category } = getRandomWord();
    setSoloWord(word);
    setSoloCategory(category);
    setSoloGuessed([]);
    setSoloStatus("PLAYING");
    setMode("SOLO");
  }, []);

  // Initialize Roles & Scores (Host Only)
  useEffect(() => {
    if (
      dbRoom &&
      mode === "ONLINE" &&
      dbPlayers.length === 2 &&
      !dbRoom.state?.makerId &&
      dbRoom.host_id === userId
    ) {
      updateRoomState({
        makerId: dbPlayers[0].user_id,
        guesserId: dbPlayers[1].user_id,
        scores: {
          [dbPlayers[0].user_id]: 0,
          [dbPlayers[1].user_id]: 0,
        },
        word: "",
        category: "",
        guessedLetters: [],
      });
    }
  }, [dbRoom, mode, dbPlayers, userId, updateRoomState]);

  const addGuessedLetter = useCallback(
    (letter: string) => {
      if (isSolo) {
        if (soloStatus !== "PLAYING" || soloGuessed.includes(letter)) return;
        const nextGuessed = [...soloGuessed, letter];
        setSoloGuessed(nextGuessed);

        const newIncorrect = nextGuessed.filter(
          (l) => !soloWord.toLowerCase().includes(l.toLowerCase()),
        );
        const wordWon = soloWord
          .split("")
          .every((l) => l === " " || nextGuessed.includes(l.toLowerCase()));

        if (wordWon) setSoloStatus("WON");
        else if (newIncorrect.length >= MAX_MISTAKES) setSoloStatus("LOST");
      } else {
        if (
          isWinner ||
          isLoser ||
          isMaker ||
          guessedLetters.some((l) => l.toLowerCase() === letter.toLowerCase())
        )
          return;
        const nextGuessed = [...guessedLetters, letter];
        updateRoomState({ guessedLetters: nextGuessed });

        const newIncorrect = nextGuessed.filter(
          (l) => !currentWord.toLowerCase().includes(l.toLowerCase()),
        );
        const wordWon = currentWord
          .split("")
          .every(
            (l) =>
              l === " " ||
              nextGuessed.some((g) => g.toLowerCase() === l.toLowerCase()),
          );

        if (wordWon || newIncorrect.length >= MAX_MISTAKES) {
          updateRoomStatus("FINISHED");
        }
      }
    },
    [
      isSolo,
      soloStatus,
      soloGuessed,
      soloWord,
      isWinner,
      isLoser,
      isMaker,
      guessedLetters,
      currentWord,
      updateRoomState,
      updateRoomStatus,
    ],
  );

  const resetSolo = () => {
    const { word, category } = getRandomWord();
    setSoloWord(word);
    setSoloCategory(category);
    setSoloGuessed([]);
    setSoloStatus("PLAYING");
  };

  if (!mode) {
    return (
      <div className="flex flex-col items-center gap-12 py-20 bg-nexus-dark min-h-[80vh]">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-8xl font-black italic tracking-tighter bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent"
        >
          HANGMAN
        </motion.h1>

        <div className="flex gap-8">
          <button
            onClick={startSoloMission}
            className="group relative px-16 py-10 bg-white/5 border border-white/10 rounded-[2.5rem] hover:bg-white/10 transition-all text-center overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-nexus-cyan/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="text-4xl font-black italic text-nexus-cyan relative z-10">
              SOLO MISSION
            </div>
            <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-2 relative z-10 text-center">
              Defeat the Noose
            </div>
          </button>

          <button
            onClick={() => {
              setMode("ONLINE");
              setInternalSearching(true);
              findOrCreateMatch().then(() => setInternalSearching(false));
            }}
            className="group relative px-16 py-10 bg-white/5 border border-white/10 rounded-[2.5rem] hover:bg-white/10 transition-all text-center overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-nexus-violet/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="text-4xl font-black italic text-nexus-violet relative z-10">
              BATTLE NETWORK
            </div>
            <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-2 relative z-10 text-center">
              Global Word War
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (phase === "SEARCHING") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8">
        <div className="w-24 h-24 border-4 border-nexus-cyan border-t-transparent rounded-full animate-spin" />
        <h2 className="text-4xl font-black italic tracking-widest animate-pulse uppercase">
          Syncing Multiverse...
        </h2>
        <p className="text-gray-500 font-bold uppercase tracking-[0.2em]">
          Searching for active opponents
        </p>
        <button
          onClick={() => setMode(null)}
          className="px-8 py-3 bg-white/5 border border-white/10 text-gray-400 hover:text-white uppercase font-black tracking-widest rounded-xl transition-all"
        >
          Abort Mission
        </button>
      </div>
    );
  }

  if (phase === "SETUP") {
    return (
      <HangmanWordSetup
        onSet={(word, category) =>
          updateRoomState({ word, category, guessedLetters: [] })
        }
      />
    );
  }

  if (phase === "WAITING_FOR_WORD") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8">
        <div className="w-16 h-16 border-4 border-nexus-violet border-t-transparent rounded-full animate-spin" />
        <h2 className="text-3xl font-black italic tracking-widest uppercase">
          Opposition is setting the trap...
        </h2>
        <p className="text-gray-500 font-bold uppercase">
          Waiting for {opponent?.username || "Maker"} to enter word
        </p>
        <button
          onClick={() => setMode(null)}
          className="text-gray-600 hover:text-white uppercase text-xs font-black tracking-widest mt-4"
        >
          Leave Lobby
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-12 py-12 px-6 max-w-7xl mx-auto w-full">
      <div className="w-full flex justify-between items-center bg-white/5 p-6 rounded-3xl border border-white/10 backdrop-blur-2xl">
        <button
          onClick={() => setMode(null)}
          className="text-gray-500 hover:text-white font-black uppercase tracking-tighter text-sm"
        >
          ← Exit Session
        </button>

        <div className="flex items-center gap-12">
          {/* My Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest">
              {isMaker ? "Maker" : "Guesser"} (You)
            </span>
            <span className="text-sm font-bold text-white truncate max-w-[100px]">
              {username}
            </span>
            <span className="text-2xl font-black italic text-nexus-cyan mt-1">
              {dbRoom?.state?.scores?.[userId] || 0}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
                MISTAKES
              </div>
              <div className="text-2xl font-black italic text-red-500">
                {incorrectLetters.length}/{MAX_MISTAKES}
              </div>
            </div>
            <div className="h-10 w-px bg-white/10" />
            <div className="text-nexus-cyan font-black italic tracking-widest text-xl">
              VS
            </div>
            <div className="h-10 w-px bg-white/10" />
          </div>

          {/* Opponent Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest">
              {!isMaker ? "Maker" : "Guesser"}
            </span>
            <span className="text-sm font-bold text-gray-400 truncate max-w-[100px]">
              {opponent?.username || (isSolo ? "CPU" : "Searching...")}
            </span>
            <span className="text-2xl font-black italic text-white/40 mt-1">
              {opponent ? dbRoom?.state?.scores?.[opponent.user_id] || 0 : "-"}
            </span>
          </div>
        </div>

        <div className="text-white/10 font-black italic uppercase text-xs">
          Room: {dbRoom?.code || "Local"}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 w-full items-center">
        <div className="flex justify-center p-12 bg-white/5 rounded-[3rem] border border-white/10 shadow-2xl relative overflow-hidden h-[500px]">
          <div className="absolute inset-0 bg-linear-to-b from-white/5 to-transparent pointer-events-none" />
          <HangmanDrawing numberOfGuesses={incorrectLetters.length} />
        </div>

        <div className="flex flex-col gap-12 items-center">
          <div className="flex flex-col items-center gap-4">
            <WordDisplay
              wordToGuess={currentWord}
              guessedLetters={guessedLetters}
              reveal={isLoser}
            />
            <div className="flex gap-6 mt-4">
              <div className="px-6 py-2 bg-white/5 border border-white/10 rounded-full text-sm font-bold text-gray-400 uppercase tracking-widest italic">
                Category:{" "}
                <span className="text-nexus-cyan">{currentCategory}</span>
              </div>
              <div className="px-6 py-2 bg-white/5 border border-white/10 rounded-full text-sm font-bold text-gray-400 uppercase tracking-widest italic">
                Length:{" "}
                <span className="text-nexus-cyan">
                  {currentWord.replace(/\s/g, "").length}
                </span>
              </div>
              <div className="px-6 py-2 bg-white/5 border border-white/10 rounded-full text-sm font-bold text-gray-400 uppercase tracking-widest italic">
                Words:{" "}
                <span className="text-nexus-cyan">
                  {currentWord.trim().split(/\s+/).filter(Boolean).length}
                </span>
              </div>
            </div>
          </div>
          <div className="w-full max-w-xl bg-white/5 p-8 rounded-3xl border border-white/10 backdrop-blur-md">
            <Keyboard
              activeLetters={guessedLetters.filter((l) =>
                currentWord.toLowerCase().includes(l.toLowerCase()),
              )}
              inactiveLetters={incorrectLetters}
              addGuessedLetter={addGuessedLetter}
              disabled={
                isWinner ||
                isLoser ||
                (mode === "ONLINE" && !isSolo && dbPlayers.length < 2)
              }
            />
          </div>
        </div>
      </div>

      <AnimatePresence>
        {(isWinner || isLoser) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex flex-col items-center justify-center p-6"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="text-center space-y-8"
            >
              <h2
                className={`text-9xl font-black italic uppercase tracking-tighter ${isWinner ? "text-green-500" : "text-red-500"}`}
              >
                {isWinner ? "MISSION SUCCESS" : "TERMINATED"}
              </h2>
              <p className="text-2xl font-bold text-gray-400 uppercase tracking-widest">
                The word was:{" "}
                <span className="text-white underline decoration-nexus-cyan underline-offset-8">
                  {currentWord}
                </span>
              </p>
              <div className="flex gap-6 justify-center">
                {isSolo ? (
                  <button
                    onClick={resetSolo}
                    className="px-12 py-5 bg-white text-black font-black italic rounded-2xl hover:scale-105 transition-transform uppercase tracking-widest text-xl"
                  >
                    Re-Deploy
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      const newMakerId = dbRoom?.state?.guesserId || "";
                      const newGuesserId = dbRoom?.state?.makerId || "";
                      const currentScores = dbRoom?.state?.scores || {};

                      // Increment score if there was a winner
                      const newScores = { ...currentScores };
                      if (isWinner && dbRoom?.state?.guesserId) {
                        newScores[dbRoom.state.guesserId] =
                          (newScores[dbRoom.state.guesserId] || 0) + 1;
                      } else if (isLoser && dbRoom?.state?.makerId) {
                        newScores[dbRoom.state.makerId] =
                          (newScores[dbRoom.state.makerId] || 0) + 1;
                      }

                      updateRoomState({
                        makerId: newMakerId,
                        guesserId: newGuesserId,
                        word: "",
                        category: "",
                        guessedLetters: [],
                        scores: newScores,
                      });
                      updateRoomStatus("PLAYING");
                    }}
                    className="px-12 py-5 bg-nexus-violet text-white font-black italic rounded-2xl hover:scale-105 transition-transform uppercase tracking-widest text-xl shadow-lg shadow-nexus-violet/30"
                  >
                    Next Round (Swap Roles)
                  </button>
                )}
                <button
                  onClick={() => setMode(null)}
                  className="px-12 py-5 bg-white/5 border border-white/10 text-white font-black italic rounded-2xl hover:bg-white/10 transition-all uppercase tracking-widest text-xl"
                >
                  Return to Hub
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
