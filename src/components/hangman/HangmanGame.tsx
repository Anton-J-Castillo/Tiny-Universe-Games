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
  rematch_requested_by?: string | null;
  rematch_accepted_by?: string | null;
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
    updateRoom,
    leaveRoom,
    requestRematch,
    acceptRematch,
    declineRematch,
  } = useSupabaseGame<HangmanRoomState, Record<string, unknown>>(
    "hangman",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);

  const handleExit = useCallback(async () => {
    setInternalSearching(false);
    await leaveRoom();
    setMode(null);
  }, [leaveRoom]);

  // Derived
  const isSolo = mode === "SOLO";
  const opponent = useMemo(() => {
    if (mode !== "ONLINE") return null;
    // Find the player that ISN'T me.
    const other = dbPlayers.find((p) => p.user_id !== userId);
    if (other) return other;

    // Fallback: If we have 2 players but find failed (ID mismatch?), return the one that isn't at our index
    if (dbPlayers.length === 2) {
      const myIdx = dbPlayers.findIndex((p) => p.user_id === userId);
      return dbPlayers[myIdx === 0 ? 1 : 0];
    }
    return null;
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

  const isGuesser = useMemo(() => {
    if (isSolo) return true;
    return dbRoom?.state?.guesserId === userId;
  }, [isSolo, dbRoom?.state?.guesserId, userId]);

  const isSpectator = useMemo(() => {
    if (isSolo) return false;
    return !isMaker && !isGuesser;
  }, [isSolo, isMaker, isGuesser]);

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
    if (!dbRoom || internalSearching) return "CONNECTING";
    if (dbPlayers.length < 2) return "WAITING_OPPONENT";
    if (dbRoom.status === "FINISHED") return "RESULTS";
    if (!dbRoom.state?.word) return isMaker ? "SETUP" : "WAITING_FOR_WORD";
    // Unified PLAYING phase for everyone if word exists
    return "PLAYING";
  }, [mode, dbRoom, internalSearching, dbPlayers.length, isMaker]);

  // AUTO-EXIT: Return to lobby if opponent leaves mid-game
  useEffect(() => {
    if (
      mode === "ONLINE" &&
      dbRoom &&
      !internalSearching &&
      phase !== "CONNECTING" &&
      phase !== "WAITING_OPPONENT" &&
      dbPlayers.length < 2
    ) {
      console.log("[Hangman] Opponent left. Returning to lobby.");
      const timer = setTimeout(() => handleExit(), 0);
      return () => clearTimeout(timer);
    }
  }, [mode, dbRoom, internalSearching, phase, dbPlayers.length, handleExit]);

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
      // Sort players first to have a stable order, then pick one randomly
      const sorted = [...dbPlayers].sort((a, b) =>
        a.user_id.localeCompare(b.user_id),
      );
      const isFirstSortedMaker = Math.random() > 0.5;
      const maker = sorted[isFirstSortedMaker ? 0 : 1];
      const guesser = sorted[isFirstSortedMaker ? 1 : 0];

      console.log("[HangmanGame] Initializing roles:", {
        maker: maker.user_id,
        guesser: guesser.user_id,
      });

      updateRoomState({
        makerId: maker.user_id,
        guesserId: guesser.user_id,
        scores: {
          [sorted[0].user_id]: 0,
          [sorted[1].user_id]: 0,
        },
        word: "",
        category: "",
        guessedLetters: [],
      });
    }
  }, [dbRoom, mode, dbPlayers, userId, updateRoomState]);

  // --- Rematch Logic (Host Only) ---
  useEffect(() => {
    const handleRematchTransition = async () => {
      const rematchRequestedBy = dbRoom?.state?.rematch_requested_by;
      const rematchAcceptedBy = dbRoom?.state?.rematch_accepted_by;

      if (
        dbRoom &&
        rematchAcceptedBy &&
        dbRoom.host_id === userId &&
        mode === "ONLINE" &&
        rematchAcceptedBy !== rematchRequestedBy
      ) {
        console.log("[HangmanGame] Rematch transition triggered by host:", {
          requestedBy: rematchRequestedBy,
          acceptedBy: rematchAcceptedBy,
        });
        const prevMakerId = dbRoom.state?.makerId;
        const prevGuesserId = dbRoom.state?.guesserId;
        const result = dbRoom.state?.result as string | undefined;
        const currentScores = dbRoom.state?.scores || {};
        const newScores = { ...currentScores };

        if (!prevMakerId || !prevGuesserId) return;

        // Award point for previous round if finished
        if (dbRoom.status === "FINISHED") {
          if (result === "GUESSER_WIN" && prevGuesserId) {
            newScores[prevGuesserId] = (newScores[prevGuesserId] || 0) + 1;
          } else if (result === "MAKER_WIN" && prevMakerId) {
            newScores[prevMakerId] = (newScores[prevMakerId] || 0) + 1;
          }
        }

        // Swap roles and reset for next round - atomic update through updateRoom
        await updateRoom({
          status: "PLAYING" as const,
          state: {
            ...dbRoom.state,
            makerId: prevGuesserId,
            guesserId: prevMakerId,
            word: "",
            category: "",
            guessedLetters: [],
            scores: newScores,
            result: null,
            rematch_requested_by: null,
            rematch_accepted_by: null,
          } as Partial<HangmanRoomState>,
        });
      }
    };

    if (dbRoom?.state?.rematch_accepted_by && dbRoom.host_id === userId) {
      handleRematchTransition();
    }
  }, [dbRoom, mode, userId, updateRoom]);

  const addGuessedLetter = useCallback(
    (rawLetter: string) => {
      const letter = rawLetter.toLowerCase();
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
          updateRoom({
            status: "FINISHED",
            state: {
              ...(dbRoom?.state || {}),
              result: wordWon ? "GUESSER_WIN" : "MAKER_WIN",
              guessedLetters: nextGuessed,
            },
          });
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
      updateRoom,
      dbRoom?.state,
      updateRoomState,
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
      <div className="flex flex-col items-center gap-6 sm:gap-12 py-8 sm:py-20 bg-background min-h-[80vh] px-4">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-6xl sm:text-8xl font-black italic tracking-tighter text-foreground text-center"
        >
          HANGMAN
        </motion.h1>

        <div className="flex flex-col sm:flex-row gap-6 sm:gap-8 w-full max-w-4xl">
          <button
            onClick={startSoloMission}
            className="group relative flex-1 px-8 sm:px-16 py-8 sm:py-10 bg-card border-4 border-kid-blue rounded-2xl sm:rounded-[2.5rem] hover:scale-[1.02] transition-all text-center overflow-hidden shadow-xl"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-nexus-cyan/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="text-2xl sm:text-4xl font-black italic text-nexus-cyan relative z-10">
              SOLO MISSION
            </div>
            <div className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest mt-2 relative z-10 text-center">
              Defeat the Noose
            </div>
          </button>

          <button
            onClick={() => {
              setMode("ONLINE");
              setInternalSearching(true);
              findOrCreateMatch().then(() => setInternalSearching(false));
            }}
            className="group relative flex-1 px-8 sm:px-16 py-8 sm:py-10 bg-card border-4 border-kid-purple rounded-2xl sm:rounded-[2.5rem] hover:scale-[1.02] transition-all text-center overflow-hidden shadow-xl"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-nexus-violet/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="text-2xl sm:text-4xl font-black italic text-nexus-violet relative z-10">
              BATTLE NETWORK
            </div>
            <div className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest mt-2 relative z-10 text-center">
              Global Word War
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (phase === "CONNECTING") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8">
        <div className="w-24 h-24 border-4 border-nexus-cyan border-t-transparent rounded-full animate-spin" />
        <h2 className="text-4xl font-black italic tracking-widest animate-pulse uppercase">
          {dbPlayers.length >= 2 ? "Match Found!" : "Syncing Multiverse..."}
        </h2>
        <p className="text-gray-500 font-bold uppercase tracking-[0.2em]">
          Establishing Secure Link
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

  if (phase === "WAITING_OPPONENT") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8 p-4 text-center">
        <div className="relative">
          <div className="w-32 h-32 border-4 border-white/10 rounded-full animate-ping absolute inset-0" />
          <div className="w-32 h-32 border-4 border-nexus-cyan rounded-full flex items-center justify-center bg-background relative z-10">
            <span className="text-4xl">📡</span>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-4xl sm:text-5xl font-black italic tracking-tighter uppercase">
            Scanning for Signals
          </h2>
          <p className="text-gray-500 font-bold uppercase tracking-widest">
            Waiting for an opponent to join
          </p>
        </div>

        {dbRoom?.code && (
          <div className="flex flex-col items-center gap-4 bg-card p-8 rounded-3xl border-2 border-border animate-in fade-in zoom-in duration-500">
            <span className="text-xs font-black text-nexus-cyan uppercase tracking-[0.4em]">
              Mission Code
            </span>
            <div className="text-6xl font-black text-foreground tracking-widest font-mono">
              {dbRoom.code}
            </div>
            <p className="text-xs text-gray-500 font-bold max-w-[200px]">
              Share this code with a friend to duel immediately
            </p>
          </div>
        )}

        <button
          onClick={handleExit}
          className="mt-8 px-8 py-3 bg-white/5 border border-white/10 text-gray-400 hover:text-white uppercase font-black tracking-widest rounded-xl transition-all hover:bg-red-500/10 hover:border-red-500/50"
        >
          Cancel Search
        </button>
      </div>
    );
  }

  if (phase === "SETUP") {
    return (
      <HangmanWordSetup
        onSet={(word, category) => {
          updateRoomState({ word, category, guessedLetters: [] });
          updateRoomStatus("PLAYING");
        }}
      />
    );
  }

  if (phase === "WAITING_FOR_WORD") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8">
        <div className="w-16 h-16 border-4 border-nexus-violet border-t-transparent rounded-full animate-spin" />
        <h2 className="text-3xl font-black italic tracking-widest uppercase text-foreground">
          Opposition is setting the trap...
        </h2>
        <p className="text-muted-foreground font-bold uppercase">
          Waiting for {opponent?.username || "Maker"} to enter word
        </p>
        <button
          onClick={() => setMode(null)}
          className="text-muted-foreground hover:text-foreground uppercase text-xs font-black tracking-widest mt-4"
        >
          Leave Lobby
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-8 sm:gap-12 py-8 sm:py-12 px-4 sm:px-6 max-w-7xl mx-auto w-full bg-background text-foreground">
      <div className="w-full flex flex-col sm:flex-row justify-between items-center bg-card p-4 sm:p-6 rounded-2xl sm:rounded-3xl border-4 border-border shadow-xl gap-4 sm:gap-0">
        <button
          onClick={handleExit}
          className="text-muted-foreground hover:text-foreground font-black uppercase tracking-tighter text-xs sm:text-sm order-2 sm:order-0"
        >
          ← Exit Session
        </button>

        <div className="flex items-center gap-4 sm:gap-12 order-1 sm:order-0">
          <div className="flex flex-col items-center">
            <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">
              {isMaker
                ? "Maker"
                : isGuesser
                  ? "Guesser"
                  : isSpectator
                    ? "Spectator"
                    : "Player"}{" "}
              {mode === "ONLINE" && "(You)"}
            </span>
            <span className="text-sm font-bold text-foreground truncate max-w-[100px]">
              {username}
            </span>
            <span className="text-2xl font-black italic text-nexus-cyan mt-1">
              {dbRoom?.state?.scores?.[userId] || 0}
            </span>
          </div>

          <div className="h-10 w-px bg-border" />
          <div className="text-nexus-cyan font-black italic tracking-widest text-xl">
            VS
          </div>
          <div className="h-10 w-px bg-border" />

          {/* Opponent Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">
              {!isMaker ? "Maker" : "Guesser"}
            </span>
            <span className="text-sm font-bold text-muted-foreground truncate max-w-[100px]">
              {opponent?.username || (isSolo ? "CPU" : "Searching...")}
            </span>
            <span className="text-2xl font-black italic text-muted-foreground/40 mt-1">
              {opponent ? dbRoom?.state?.scores?.[opponent.user_id] || 0 : "-"}
            </span>
          </div>
        </div>

        {/* Status indicator */}
        <div className="flex flex-col items-center sm:items-end gap-2 order-3 sm:order-0">
          {(!isMaker || isSolo) && (
            <div
              className={`px-3 py-1 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-widest ${isSolo ? "bg-nexus-cyan/20 text-nexus-cyan" : "bg-green-500/20 text-green-500"}`}
            >
              Your Turn to Guess
            </div>
          )}
          <div className="text-muted-foreground/40 font-black italic uppercase text-[8px] sm:text-xs">
            Room: {dbRoom?.code || "Local"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 w-full items-center">
        <div className="flex justify-center p-12 bg-card rounded-[3rem] border-4 border-border shadow-xl relative overflow-hidden h-[500px]">
          <div className="absolute inset-0 bg-linear-to-b from-white/5 to-transparent pointer-events-none" />
          <HangmanDrawing numberOfGuesses={incorrectLetters.length} />
        </div>

        <div className="flex flex-col gap-12 items-center">
          <div className="flex flex-col items-center gap-4">
            {!isSolo && (
              <div className="mb-2 text-center animate-in fade-in slide-in-from-top-4 duration-700">
                <span className="text-[8px] font-black text-muted-foreground uppercase tracking-[0.5em] block mb-1">
                  Active Mission
                </span>
                <p className="text-sm sm:text-lg font-black italic text-foreground uppercase tracking-widest">
                  {isGuesser
                    ? "Neural reconstruction in progress"
                    : isMaker
                      ? `${opponent?.username || "Guesser"} is decoding your word`
                      : "Monitoring reconstruction sequence"}
                </p>
              </div>
            )}
            <WordDisplay
              wordToGuess={currentWord}
              guessedLetters={guessedLetters}
              reveal={isLoser}
            />
            <div className="flex flex-wrap justify-center gap-4 mt-6">
              <div className="px-4 py-2 bg-nexus-dark/50 border border-white/5 rounded-2xl flex flex-col items-center min-w-[80px]">
                <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">
                  Category
                </span>
                <span className="text-sm font-bold text-nexus-cyan uppercase truncate max-w-[120px]">
                  {currentCategory}
                </span>
              </div>
              <div className="px-4 py-2 bg-muted/50 border border-border rounded-2xl flex flex-col items-center min-w-[80px]">
                <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">
                  Letters
                </span>
                <span className="text-sm font-bold text-foreground uppercase">
                  {currentWord.replace(/\s/g, "").length}
                </span>
              </div>
              <div className="px-4 py-2 bg-nexus-cyan/10 border border-nexus-cyan/20 rounded-2xl flex flex-col items-center min-w-[80px] shadow-[0_0_15px_rgba(6,182,212,0.1)]">
                <span className="text-[8px] font-black text-nexus-cyan uppercase tracking-widest">
                  Word Count
                </span>
                <span className="text-xl font-black text-foreground">
                  {currentWord.trim().split(/\s+/).filter(Boolean).length}
                </span>
              </div>
              {currentWord.includes(" ") && (
                <div className="px-4 py-2 bg-muted/50 border border-border rounded-2xl flex flex-col items-center min-w-[80px]">
                  <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">
                    Spaces
                  </span>
                  <span className="text-sm font-bold text-foreground uppercase">
                    {currentWord.split(" ").length - 1}
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="w-full max-w-xl bg-card p-8 rounded-3xl border-4 border-border shadow-xl min-h-[300px]">
            <Keyboard
              activeLetters={guessedLetters.filter((l) =>
                currentWord.toLowerCase().includes(l.toLowerCase()),
              )}
              inactiveLetters={incorrectLetters}
              addGuessedLetter={addGuessedLetter}
              disabled={
                isWinner ||
                isLoser ||
                !isGuesser ||
                (mode === "ONLINE" && !isSolo && dbPlayers.length < 2)
              }
            />
            <div className="flex justify-center gap-4 mt-8 pt-6 border-t border-border/50">
              {[...Array(MAX_MISTAKES)].map((_, i) => (
                <div
                  key={i}
                  className={`text-3xl font-black italic transition-all duration-500 ${
                    i < incorrectLetters.length
                      ? "text-red-500 scale-125 drop-shadow-[0_0_10px_rgba(239,68,68,0.5)]"
                      : "text-muted-foreground/20"
                  }`}
                >
                  X
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {(isWinner || isLoser) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-black/95 backdrop-blur-xl z-50 flex flex-col items-center justify-center p-4 sm:p-8"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="text-center space-y-6 sm:space-y-12 w-full max-w-4xl"
            >
              <div className="space-y-4">
                <h2
                  className={`text-4xl sm:text-7xl md:text-9xl font-black italic uppercase tracking-tighter leading-none ${isWinner ? "text-green-500" : "text-red-500"}`}
                >
                  {isWinner ? "MISSION SUCCESS" : "TERMINATED"}
                </h2>
                <p className="text-[10px] sm:text-xs font-black text-muted-foreground/60 uppercase tracking-[0.5em]">
                  Neural Reconstruction {isWinner ? "Verified" : "Failed"}
                </p>
              </div>

              <div className="bg-muted/10 border border-border rounded-[3rem] p-8 sm:p-16 space-y-4 sm:space-y-8 shadow-4xl mx-4 sm:mx-0">
                <p className="text-muted-foreground text-sm sm:text-xl font-bold uppercase tracking-widest leading-relaxed">
                  The target word was
                </p>
                <div className="text-4xl sm:text-7xl lg:text-9xl font-black text-nexus-cyan italic uppercase tracking-widest underline decoration-foreground/20 underline-offset-8 sm:underline-offset-20 wrap-break-word">
                  {currentWord}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-4 sm:gap-8 justify-center items-center px-4">
                {isSolo ? (
                  <button
                    onClick={resetSolo}
                    className="w-full sm:w-auto px-12 py-5 bg-foreground text-background font-black italic rounded-2xl hover:scale-110 active:scale-95 transition-all uppercase tracking-widest text-lg sm:text-xl shadow-5xl"
                  >
                    Re-Deploy
                  </button>
                ) : (
                  <div className="flex flex-col items-center gap-6 w-full sm:w-auto">
                    <div className="flex flex-col sm:flex-row gap-4 w-full justify-center">
                      {dbRoom?.state?.rematch_requested_by === userId ? (
                        <div className="px-12 py-5 bg-muted/10 text-muted-foreground/60 font-black italic rounded-2xl animate-pulse uppercase tracking-widest text-lg sm:text-xl text-center border border-border/50 min-w-[240px]">
                          Waiting for {opponent?.username || "Opponent"}...
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            if (dbRoom?.state?.rematch_requested_by)
                              acceptRematch();
                            else requestRematch();
                          }}
                          className={`w-full sm:w-auto px-12 py-5 font-black italic rounded-2xl transition-all uppercase tracking-widest text-lg sm:text-xl shadow-5xl active:scale-95 cursor-pointer relative z-50 ${
                            dbRoom?.state?.rematch_requested_by
                              ? "bg-nexus-cyan text-black hover:scale-110 shadow-[0_0_30px_rgba(6,182,212,0.4)] border-2 border-white/20"
                              : "bg-nexus-purple text-white hover:scale-105"
                          }`}
                        >
                          {dbRoom?.state?.rematch_requested_by
                            ? "Accept Rematch"
                            : "Play Again"}
                        </button>
                      )}

                      {(dbRoom?.state?.rematch_requested_by !== userId ||
                        !dbRoom?.state?.rematch_requested_by) && (
                        <button
                          onClick={
                            dbRoom?.state?.rematch_requested_by
                              ? declineRematch
                              : handleExit
                          }
                          className="w-full sm:w-auto px-12 py-5 bg-muted/10 border border-border text-foreground font-black italic rounded-2xl hover:bg-muted/20 transition-all uppercase tracking-widest text-lg sm:text-xl active:scale-95"
                        >
                          {dbRoom?.state?.rematch_requested_by
                            ? "Decline"
                            : "Nexus Hub"}
                        </button>
                      )}
                    </div>

                    {/* Opponent Request Indicator (Below Button) */}
                    {dbRoom?.state?.rematch_requested_by &&
                      dbRoom.state.rematch_requested_by !== userId && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="bg-nexus-cyan/5 border border-nexus-cyan/20 px-8 py-3 rounded-2xl backdrop-blur-md"
                        >
                          <span className="text-nexus-cyan text-xs font-black uppercase tracking-[0.3em] animate-pulse text-center block">
                            {opponent?.username || "Opponent"} IS REQUESTING A
                            REMATCH!
                          </span>
                        </motion.div>
                      )}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
