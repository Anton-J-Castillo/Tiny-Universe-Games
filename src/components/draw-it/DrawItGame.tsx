"use client";

import React, { useState, useMemo, useCallback } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import DrawingCanvas, { DrawPath } from "./DrawingCanvas";
import { motion, AnimatePresence } from "framer-motion";
import { getPersistentGuestId } from "@/lib/multiplayer/identity";

type GamePhase = "HUB" | "SEARCHING" | "PLAYING" | "INTERMISSION" | "RESULT";

interface Guess {
  userId: string;
  username: string;
  text: string;
  correct: boolean;
}

interface DrawItRoomState extends Record<string, unknown> {
  currentDrawerId: string | null;
  currentWord: string | null;
  round: number;
  guesses: Guess[];
  scores: Record<string, number>;
  usedDrawers: string[];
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
  } = useSupabaseGame<DrawItRoomState, Record<string, unknown>, string>(
    "drawit",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);
  const [guessInput, setGuessInput] = useState("");

  // Derived
  const phase = useMemo<GamePhase>(() => {
    if (!dbRoom) return internalSearching ? "SEARCHING" : "HUB";
    if (dbRoom.status === "LOBBY") return "HUB";
    if (dbRoom.status === "INTERMISSION") return "INTERMISSION";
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
    const initialScores: Record<string, number> = {};
    dbPlayers.forEach((p) => (initialScores[p.user_id] = 0));

    await updateRoomState({
      currentDrawerId: userId,
      currentWord: randomWord,
      round: 1,
      guesses: [],
      scores: initialScores,
      usedDrawers: [userId],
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
      const newGuesses: Guess[] = [
        ...guesses,
        { userId, username, text: guessInput.trim(), correct: isCorrect },
      ];

      await updateRoomState({ guesses: newGuesses });
      setGuessInput("");

      if (isCorrect) {
        // Extract room state safely for updates
        const roomScores = dbRoom?.state?.scores || {};
        const roomUsedDrawers = dbRoom?.state?.usedDrawers || [];
        const roomRound = dbRoom?.state?.round || 1;
        const currentDrawer = dbRoom?.state?.currentDrawerId;

        const currentScores = { ...roomScores };
        currentScores[userId] = (currentScores[userId] || 0) + 10;
        if (currentDrawer) {
          currentScores[currentDrawer] =
            (currentScores[currentDrawer] || 0) + 5;
        }

        const usedDrawers = [...roomUsedDrawers];
        const available = dbPlayers.filter(
          (p) => !usedDrawers.includes(p.user_id),
        );

        let nextDrawerId: string;
        let nextUsedDrawers: string[];

        if (available.length > 0) {
          nextDrawerId =
            available[Math.floor(Math.random() * available.length)].user_id;
          nextUsedDrawers = [...usedDrawers, nextDrawerId];
        } else {
          nextDrawerId =
            dbPlayers[Math.floor(Math.random() * dbPlayers.length)].user_id;
          nextUsedDrawers = [nextDrawerId];
        }

        const nextWord = WORDS[Math.floor(Math.random() * WORDS.length)];

        await updateRoomStatus("INTERMISSION");

        setTimeout(async () => {
          await updateRoomState({
            currentDrawerId: nextDrawerId,
            currentWord: nextWord,
            round: roomRound + 1,
            guesses: [],
            scores: currentScores,
            usedDrawers: nextUsedDrawers,
            lastPath: null,
            clearTrigger: Date.now(),
          });
          await updateRoomStatus("PLAYING");
        }, 5000);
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
      dbPlayers,
      dbRoom?.state, // Use the state object directly since we destructure inside
    ],
  );

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-nexus-dark min-h-[80vh]">
        <h1 className="text-6xl sm:text-8xl font-black italic tracking-tighter bg-linear-to-r from-nexus-cyan to-blue-500 bg-clip-text text-transparent uppercase text-center">
          DRAW IT
        </h1>

        {!dbRoom ? (
          <div className="flex flex-col md:flex-row gap-8 w-full max-w-4xl px-4">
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
    <div className="flex flex-col gap-4 py-4 px-4 sm:px-8 max-w-full mx-auto w-full min-h-screen bg-nexus-dark">
      {/* Horizontal Score HUD - Expanded for wide screens */}
      <div className="w-full flex items-center gap-6 bg-white/5 p-5 rounded-2xl border border-white/10 backdrop-blur-2xl overflow-x-auto no-scrollbar shadow-xl">
        <div className="flex items-center gap-3 pr-6 border-r border-white/10 shrink-0">
          <span className="text-xs font-black text-nexus-cyan uppercase tracking-widest italic">
            Target Sync
          </span>
          <div className="text-lg font-black text-white/40">
            {dbRoom?.state?.round || 0}
          </div>
        </div>
        <div className="flex items-center gap-10">
          {dbPlayers.map((p) => (
            <div key={p.user_id} className="flex items-center gap-4 shrink-0">
              <div className="flex flex-col">
                <span
                  className={`text-[8px] font-black uppercase tracking-[0.2em] ${p.user_id === dbRoom?.state?.currentDrawerId ? "text-nexus-cyan" : "text-gray-500"}`}
                >
                  {p.user_id === dbRoom?.state?.currentDrawerId
                    ? "Drawing"
                    : "Agent"}
                </span>
                <span className="text-base font-bold text-white truncate max-w-[120px]">
                  {p.username}
                </span>
              </div>
              <div className="text-2xl font-black italic text-nexus-cyan">
                {dbRoom?.state?.scores?.[p.user_id] || 0}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 w-full flex-1">
        {/* Sidebar: Players & Guesses - High density */}
        <div className="w-full lg:w-80 flex flex-col gap-4">
          <div className="bg-white/5 p-6 rounded-[2rem] border border-white/10 backdrop-blur-xl flex flex-col gap-4 shadow-2xl">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-black italic text-nexus-cyan uppercase tracking-tighter">
                Squad
              </h2>
              <span className="text-xs font-bold text-white/30 uppercase tracking-[0.3em]">
                {dbPlayers.length} Linked
              </span>
            </div>
            <div className="flex flex-wrap gap-3">
              {dbPlayers.map((p) => (
                <div
                  key={p.user_id}
                  className={`px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-widest border-2 transition-all ${p.user_id === dbRoom?.state?.currentDrawerId ? "bg-nexus-cyan border-nexus-cyan text-black shadow-[0_0_15px_rgba(34,211,238,0.3)]" : "bg-white/5 border-white/10 text-gray-400"}`}
                >
                  {p.username} {p.user_id === userId ? "(You)" : ""}
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 bg-white/5 p-6 rounded-[2.5rem] border border-white/10 backdrop-blur-xl flex flex-col gap-4 overflow-hidden shadow-2xl min-h-[300px]">
            <h2 className="text-2xl font-black italic text-white/40 uppercase tracking-tighter">
              Radio Chatter
            </h2>
            <div className="flex-1 overflow-y-auto space-y-4 pr-3 scrollbar-hide">
              {guesses.map((g, i) => (
                <motion.div
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  key={i}
                  className={`p-5 rounded-3xl border-2 transition-all ${g.correct ? "bg-green-500/20 border-green-500 text-green-400 shadow-[0_0_20px_rgba(34,197,94,0.2)]" : "bg-white/5 border-white/5 text-gray-500"}`}
                >
                  <span className="text-[10px] font-black uppercase opacity-60 block mb-2 tracking-widest">
                    {g.username}
                  </span>
                  <span className="text-lg font-bold tracking-tight">
                    {g.correct ? "ACQUIRED THE TARGET!" : g.text}
                  </span>
                </motion.div>
              ))}
            </div>
            {!isDrawer && (
              <form onSubmit={handleGuess} className="mt-4 flex gap-3">
                <input
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value)}
                  placeholder="TYPE GUESS..."
                  className="flex-1 bg-white/5 border-2 border-white/10 rounded-2xl px-8 py-5 text-lg font-black uppercase tracking-widest focus:outline-none focus:border-nexus-cyan transition-all placeholder:text-white/10"
                />
                <button
                  type="submit"
                  className="px-8 bg-nexus-cyan rounded-2xl text-black font-black text-2xl hover:scale-105 transition-transform"
                >
                  🚀
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Main: Canvas - Maximized Space */}
        <div className="flex-1 bg-white/5 p-6 rounded-[2.5rem] border border-white/10 backdrop-blur-md flex flex-col gap-4 items-center justify-center relative shadow-4xl overflow-hidden min-h-[500px]">
          {/* CENTERED HEADER */}
          <div className="flex flex-col items-center gap-2 mb-4">
            {!dbRoom?.state?.currentDrawerId ? (
              <button
                onClick={handleStartGame}
                disabled={dbPlayers.length < 2}
                className="px-12 py-5 bg-nexus-blue text-white font-black italic rounded-[2rem] text-xl uppercase tracking-[0.3em] shadow-3xl hover:scale-105 active:scale-95 transition-all disabled:opacity-30 disabled:hover:scale-100"
              >
                {dbPlayers.length < 2
                  ? "Waiting for Entrants"
                  : "Initialize Logic"}
              </button>
            ) : (
              <div className="flex flex-col items-center">
                <span className="text-[12px] font-black text-nexus-cyan uppercase tracking-[0.5em] animate-pulse mb-1">
                  {isDrawer ? "TRANSMITTING TARGET" : "INTERCEPTING SIGNAL"}
                </span>
                <h2 className="text-7xl font-black italic text-white uppercase tracking-tighter drop-shadow-[0_0_20px_rgba(255,255,255,0.2)]">
                  {isDrawer ? currentWord : "??????"}
                </h2>
              </div>
            )}
          </div>

          {/* CORNER END SESSION BUTTON */}
          {dbRoom?.host_id === userId && (
            <button
              onClick={() => updateRoomStatus("FINISHED")}
              className="absolute top-10 right-10 text-red-500/40 hover:text-red-500 font-black text-[12px] uppercase tracking-[0.3em] border-2 border-red-500/10 hover:border-red-500/40 px-6 py-3 rounded-full transition-all z-20 bg-nexus-dark/50 backdrop-blur-sm"
            >
              End Session
            </button>
          )}

          <div className="w-full max-w-[1400px] h-full flex-1">
            <DrawingCanvas
              isDrawer={isDrawer}
              onDraw={handleDraw}
              remotePath={lastPath}
              clearTrigger={clearTrigger}
            />
          </div>

          <div className="text-white/5 font-black italic text-[15rem] absolute bottom-0 right-0 pointer-events-none select-none translate-x-1/4 translate-y-1/4">
            DRAW
          </div>
        </div>
      </div>

      <AnimatePresence>
        {phase === "RESULT" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/95 backdrop-blur-3xl z-50 flex items-center justify-center p-8"
          >
            <div className="text-center space-y-16 max-w-5xl w-full">
              <div className="space-y-6">
                <h2 className="text-[10rem] font-black italic text-green-500 tracking-tighter leading-none">
                  MISSION SUCCESS
                </h2>
                <p className="text-3xl font-bold text-gray-500 uppercase tracking-[0.4em]">
                  Neural Reconstruction Verified
                </p>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-[4rem] p-16 space-y-8 shadow-4xl">
                <p className="text-gray-400 text-xl font-bold uppercase tracking-widest">
                  Target Concept Was
                </p>
                <div className="text-9xl font-black text-nexus-cyan italic uppercase tracking-widest underline decoration-white underline-offset-20">
                  {currentWord}
                </div>
              </div>

              <div className="pt-12">
                <button
                  onClick={() => {
                    setInternalSearching(false);
                    updateRoomStatus("LOBBY");
                  }}
                  className="px-24 py-8 bg-white text-black font-black italic rounded-3xl text-3xl uppercase tracking-widest hover:scale-110 active:scale-95 transition-transform shadow-5xl"
                >
                  Nexus Home
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {phase === "INTERMISSION" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-nexus-dark/98 backdrop-blur-3xl z-50 flex items-center justify-center p-8"
          >
            <div className="max-w-5xl w-full text-center space-y-16">
              <div className="space-y-4">
                <span className="text-nexus-cyan font-black uppercase tracking-[0.6em] text-lg animate-pulse">
                  Signal Sync Complete
                </span>
                <h2 className="text-9xl font-black italic text-white uppercase tracking-tighter">
                  Target Acquired
                </h2>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-[4rem] p-20 space-y-8 shadow-4xl">
                <p className="text-gray-400 text-xl font-bold uppercase tracking-widest">
                  The word was
                </p>
                <div className="text-9xl font-black text-nexus-cyan italic uppercase tracking-widest underline decoration-white underline-offset-20">
                  {currentWord}
                </div>
              </div>

              <div className="flex flex-col items-center gap-8">
                <p className="text-gray-500 font-black uppercase tracking-[0.4em] text-sm">
                  Preparing next agent...
                </p>
                <div className="px-12 py-6 bg-white/5 border border-white/10 rounded-3xl flex items-center gap-6 shadow-2xl">
                  <div className="w-16 h-16 bg-nexus-cyan rounded-full flex items-center justify-center text-black text-2xl font-black shadow-[0_0_20px_rgba(34,211,238,0.5)]">
                    {dbPlayers.find(
                      (p) => p.user_id === dbRoom?.state?.currentDrawerId,
                    )?.username?.[0] || "?"}
                  </div>
                  <div className="text-left">
                    <span className="text-xs font-black text-nexus-cyan uppercase block tracking-widest mb-1">
                      Next Transmitting Agent
                    </span>
                    <span className="text-3xl font-black text-white uppercase italic tracking-tighter">
                      {dbPlayers.find(
                        (p) => p.user_id === dbRoom?.state?.currentDrawerId,
                      )?.username || "Analyzing..."}
                    </span>
                  </div>
                </div>
              </div>

              <div className="w-96 h-2 bg-white/5 rounded-full mx-auto overflow-hidden shadow-inner">
                <motion.div
                  initial={{ x: "-100%" }}
                  animate={{ x: "0%" }}
                  transition={{ duration: 5, ease: "linear" }}
                  className="w-full h-full bg-nexus-cyan shadow-[0_0_20px_rgba(34,211,238,0.6)]"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
