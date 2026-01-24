"use client";

import React, { useState, useMemo, useCallback } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import DrawingCanvas, { DrawPath } from "./DrawingCanvas";
import { motion, AnimatePresence } from "framer-motion";

type GamePhase = "HUB" | "SEARCHING" | "PLAYING" | "RESULT";

interface DrawItRoomState extends Record<string, unknown> {
  currentDrawerId: string | null;
  currentWord: string | null;
  round: number;
  guesses: {
    userId: string;
    username: string;
    text: string;
    correct: boolean;
  }[];
  lastPath: DrawPath | null;
  clearTrigger: number;
}

const WORDS = [
  "APPLE",
  "BANANA",
  "COMPUTER",
  "SPACE",
  "MOON",
  "GUITAR",
  "DRAGON",
  "ROBOT",
  "CASTLE",
  "PIZZA",
];

import { getPersistentGuestId } from "@/lib/multiplayer/identity";

export default function DrawItGame() {
  const { user } = useAuth();
  const [userId] = useState(() => user?.id || getPersistentGuestId());
  const username = useMemo(() => {
    return (
      user?.user_metadata?.username ||
      user?.email?.split("@")[0] ||
      `Guest ${userId.split("-").pop()?.substring(0, 4).toUpperCase()}`
    );
  }, [user, userId]);

  const {
    room: dbRoom,
    players: dbPlayers,
    onlineCount,
    findOrCreateMatch,
    joinOrCreateRoom,
    updateRoomState,
    updateRoomStatus,
  } = useSupabaseGame<DrawItRoomState, Record<string, unknown>>(
    "drawit",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);
  const [guessInput, setGuessInput] = useState("");

  // Derived
  const phase = useMemo<GamePhase>(() => {
    if (!dbRoom) return internalSearching ? "SEARCHING" : "HUB";
    if (dbRoom.status === "LOBBY") return "HUB"; // Re-using HUB for lobby view
    if (dbRoom.status === "FINISHED") return "RESULT";
    return "PLAYING";
  }, [dbRoom, internalSearching]);

  const isDrawer = useMemo(
    () => dbRoom?.state?.currentDrawerId === userId,
    [dbRoom?.state?.currentDrawerId, userId],
  );
  const currentWord = useMemo(
    () => dbRoom?.state?.currentWord || "",
    [dbRoom?.state?.currentWord],
  );
  const guesses = useMemo(
    () => dbRoom?.state?.guesses || [],
    [dbRoom?.state?.guesses],
  );
  const lastPath = useMemo(
    () => dbRoom?.state?.lastPath || null,
    [dbRoom?.state?.lastPath],
  );
  const clearTrigger = useMemo(
    () => (dbRoom?.state?.clearTrigger as number) || 0,
    [dbRoom?.state?.clearTrigger],
  );

  const handleStartGame = useCallback(async () => {
    if (dbPlayers.length < 1) return;
    const randomWord = WORDS[Math.floor(Math.random() * WORDS.length)];
    await updateRoomState({
      currentDrawerId: userId,
      currentWord: randomWord,
      round: 1,
      guesses: [],
      lastPath: null,
      clearTrigger: Date.now(),
    });
    await updateRoomStatus("PLAYING");
  }, [dbPlayers, userId, updateRoomState, updateRoomStatus]);

  const handleDraw = useCallback(
    (path: DrawPath) => {
      if (!isDrawer) return;
      updateRoomState({ lastPath: path });
    },
    [isDrawer, updateRoomState],
  );

  const handleGuess = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!guessInput.trim() || isDrawer) return;

      const isCorrect =
        guessInput.trim().toUpperCase() === currentWord.toUpperCase();
      const newGuesses = [
        ...guesses,
        { userId, username, text: guessInput.trim(), correct: isCorrect },
      ];

      await updateRoomState({ guesses: newGuesses });
      setGuessInput("");

      if (isCorrect) {
        // logic for next round or finish
        setTimeout(() => {
          updateRoomStatus("FINISHED");
        }, 2000);
      }
    },
    [
      guessInput,
      isDrawer,
      currentWord,
      guesses,
      userId,
      username,
      updateRoomState,
      updateRoomStatus,
    ],
  );

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-nexus-dark min-h-[80vh]">
        <h1 className="text-8xl font-black italic tracking-tighter bg-linear-to-r from-nexus-cyan to-blue-500 bg-clip-text text-transparent uppercase">
          DRAW IT
        </h1>

        {!dbRoom ? (
          <div className="flex flex-col md:flex-row gap-8 w-full max-w-4xl px-4">
            {/* Create Room */}
            <button
              onClick={() => {
                const code = Math.random()
                  .toString(36)
                  .substring(2, 7)
                  .toUpperCase();
                joinOrCreateRoom(code);
              }}
              className="flex-1 group relative p-8 bg-white/5 border border-white/10 rounded-[2rem] hover:bg-white/10 hover:border-nexus-cyan/50 transition-all text-left overflow-hidden"
            >
              <div className="absolute inset-0 bg-linear-to-br from-nexus-cyan/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10">
                <div className="text-3xl font-black italic text-nexus-cyan mb-2 text-center">
                  CREATE HUB
                </div>
                <div className="text-xs font-bold text-gray-400 uppercase tracking-widest text-center">
                  Host an art collective
                </div>
              </div>
            </button>

            {/* Join by Code */}
            <div className="flex-1 group relative p-8 bg-white/5 border border-white/10 rounded-[2rem] hover:bg-white/10 transition-all text-left">
              <div className="text-3xl font-black italic text-green-500 mb-6 text-center uppercase">
                Join Hub
              </div>
              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="ENTER CODE"
                  maxLength={5}
                  className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-center font-black tracking-[0.2em] text-white placeholder:text-white/20 focus:outline-hidden focus:border-green-500/50 transition-colors uppercase"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      joinOrCreateRoom(
                        (e.target as HTMLInputElement).value.toUpperCase(),
                      );
                    }
                  }}
                />
                <button
                  onClick={(e) => {
                    const input = e.currentTarget
                      .previousSibling as HTMLInputElement;
                    const code = input.value.trim().toUpperCase();
                    if (code.length === 5) {
                      joinOrCreateRoom(code);
                    } else {
                      alert("Please enter a valid 5-character mission code.");
                    }
                  }}
                  className="w-full py-3 bg-green-600 hover:bg-green-500 rounded-xl font-black uppercase tracking-widest text-xs transition-colors"
                >
                  INTERCEPT CHAIN
                </button>
              </div>
            </div>

            {/* Quick Play */}
            <button
              onClick={() => {
                setInternalSearching(true);
                findOrCreateMatch().then(() => setInternalSearching(false));
              }}
              className="flex-1 group relative p-8 bg-blue-600/10 border border-blue-500/20 rounded-[2rem] hover:bg-blue-600/20 hover:border-blue-500/50 transition-all text-left overflow-hidden"
            >
              <div className="text-3xl font-black italic text-blue-500 mb-2 text-center uppercase">
                Quick Match
              </div>
              <div className="text-xs font-bold text-gray-400 uppercase tracking-widest text-center">
                {onlineCount} Artists Active
              </div>
            </button>
          </div>
        ) : (
          <div className="w-full max-w-4xl bg-white/5 border border-white/10 rounded-[3rem] p-12 space-y-8">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-black italic text-white uppercase">
                Art Collective{" "}
                <span className="text-nexus-cyan">({dbPlayers.length})</span>
              </h2>
              {dbRoom.host_id === userId && (
                <button
                  onClick={handleStartGame}
                  disabled={dbPlayers.length < 2}
                  className="px-8 py-4 bg-nexus-cyan text-black font-black uppercase tracking-widest rounded-full shadow-[0_0_20px_rgba(34,211,238,0.5)] hover:scale-105 transition-all disabled:opacity-50"
                >
                  Launch Session
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {dbPlayers.map((p) => (
                <div
                  key={p.user_id}
                  className="p-6 bg-black/40 rounded-3xl border border-white/10 text-center"
                >
                  <div className="text-sm font-black text-white uppercase">
                    {p.username}
                  </div>
                  {p.user_id === userId && (
                    <div className="text-[10px] text-nexus-cyan font-bold uppercase mt-1">
                      (You)
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-8 border-t border-white/10 flex justify-between items-center">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-[0.3em]">
                Code: <span className="text-white ml-2">{dbRoom.code}</span>
              </div>
              <button
                onClick={() => window.location.reload()}
                className="text-red-500 font-black text-[10px] uppercase tracking-widest"
              >
                Disconnect
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === "SEARCHING")
    return (
      <div className="text-center p-40 animate-pulse font-black italic text-5xl opacity-50 tracking-tighter">
        ESTABLISHING NEURAL LINK...
      </div>
    );

  return (
    <div className="flex flex-col lg:flex-row gap-8 py-12 px-8 max-w-[1900px] mx-auto w-full min-h-screen">
      {/* Sidebar: Players & Guesses */}
      <div className="w-full lg:w-96 flex flex-col gap-6 h-full">
        <div className="bg-white/5 p-6 rounded-3xl border border-white/10 backdrop-blur-xl flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-black italic text-nexus-cyan uppercase">
              Squad
            </h2>
            <span className="text-xs font-bold text-white/20 uppercase tracking-widest">
              {dbPlayers.length} Linked
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {dbPlayers.map((p) => (
              <div
                key={p.user_id}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border ${p.user_id === dbRoom?.state?.currentDrawerId ? "bg-nexus-cyan border-nexus-cyan text-black" : "bg-white/5 border-white/10 text-gray-400"}`}
              >
                {p.username} {p.user_id === userId ? "(You)" : ""}
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 bg-white/5 p-6 rounded-3xl border border-white/10 backdrop-blur-xl flex flex-col gap-4 overflow-hidden">
          <h2 className="text-xl font-black italic text-white/40 uppercase">
            Radio Chatter
          </h2>
          <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-hide">
            {guesses.map((g, i) => (
              <motion.div
                initial={{ x: -10, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                key={i}
                className={`p-4 rounded-2xl border ${g.correct ? "bg-green-500/20 border-green-500 text-green-400" : "bg-white/5 border-white/5 text-gray-500"}`}
              >
                <span className="text-[10px] font-black uppercase opacity-50 block mb-1">
                  {g.username}
                </span>
                <span className="font-bold tracking-tight">
                  {g.correct ? "ACQUIRED THE TARGET!" : g.text}
                </span>
              </motion.div>
            ))}
          </div>
          {!isDrawer && (
            <form onSubmit={handleGuess} className="mt-2 flex gap-2">
              <input
                value={guessInput}
                onChange={(e) => setGuessInput(e.target.value)}
                placeholder="TYPE GUESS..."
                className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm font-black uppercase tracking-widest focus:outline-none focus:border-nexus-cyan transition-colors"
              />
              <button
                type="submit"
                className="p-4 bg-nexus-cyan rounded-2xl text-black"
              >
                🚀
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Main: Canvas */}
      <div className="flex-1 bg-white/5 p-8 rounded-[3rem] border border-white/10 backdrop-blur-md flex flex-col gap-8 items-center justify-center relative shadow-3xl">
        <div className="absolute top-8 left-8 right-8 flex justify-between items-center z-10">
          {!dbRoom?.state?.currentDrawerId ? (
            <button
              onClick={handleStartGame}
              disabled={dbPlayers.length < 2}
              className="px-10 py-4 bg-nexus-blue text-white font-black italic rounded-2xl uppercase tracking-widest shadow-2xl hover:scale-105 transition-transform disabled:opacity-30 disabled:hover:scale-100"
            >
              {dbPlayers.length < 2
                ? "Waiting for Entrants"
                : "Initialize Round"}
            </button>
          ) : (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                {isDrawer ? "TRANSMITTING TARGET" : "INTERCEPTING SIGNAL"}
              </span>
              <h2 className="text-4xl font-black italic text-white uppercase tracking-tighter">
                {isDrawer ? currentWord : "??????"}
              </h2>
            </div>
          )}
          <button
            onClick={() => updateRoomStatus("FINISHED")}
            className="text-gray-500 hover:text-white font-black text-[10px] uppercase tracking-widest"
          >
            Abort
          </button>
        </div>

        <div className="w-full max-w-5xl shadow-4xl rounded-3xl border border-white/5">
          <DrawingCanvas
            isDrawer={isDrawer}
            onDraw={handleDraw}
            remotePath={lastPath}
            clearTrigger={clearTrigger}
          />
        </div>

        <div className="text-white/10 font-black italic text-9xl absolute -bottom-10 -right-10 pointer-events-none select-none">
          DRAW
        </div>
      </div>

      <AnimatePresence>
        {phase === "RESULT" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-black/90 backdrop-blur-3xl z-50 flex items-center justify-center"
          >
            <div className="text-center space-y-8">
              <h2 className="text-9xl font-black italic text-green-500 tracking-tighter animate-bounce">
                ROUND COMPLETE
              </h2>
              <p className="text-3xl font-bold text-gray-400 uppercase tracking-widest">
                The word was:{" "}
                <span className="text-white decoration-nexus-cyan underline underline-offset-8">
                  {currentWord}
                </span>
              </p>
              <button
                onClick={() => {
                  setInternalSearching(false);
                  updateRoomStatus("LOBBY");
                }}
                className="px-16 py-6 bg-white text-black font-black italic rounded-2xl text-2xl uppercase tracking-widest hover:scale-110 transition-transform"
              >
                Next Engagement
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
