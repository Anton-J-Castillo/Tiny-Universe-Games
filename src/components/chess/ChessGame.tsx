"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { Chess } from "chess.js";
import { ChessBoard } from "./ChessBoard";
import { getBestMove } from "@/lib/chess/cpu";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import { motion, AnimatePresence } from "framer-motion";

type MatchPhase = "HUB" | "SEARCHING" | "PLAYING" | "RESULT";
type GameMode = "CPU" | "ONLINE" | null;

interface ChessRoomState extends Record<string, unknown> {
  fen: string;
  lastMove: { from: string; to: string } | null;
  history: string[];
  scores: Record<string, number>;
}

import { getPersistentGuestId } from "@/lib/multiplayer/identity";

export default function ChessGame() {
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
  const [difficulty, setDifficulty] = useState(2); // 1-4

  // Local Game
  const [localGame, setLocalGame] = useState(new Chess());
  const [localLastMove, setLocalLastMove] = useState<{
    from: string;
    to: string;
  } | null>(null);

  // Multiplayer
  const {
    room: dbRoom,
    players: dbPlayers,
    findOrCreateMatch,
    updateRoomStatus,
    updateRoomState,
  } = useSupabaseGame<ChessRoomState, Record<string, unknown>>(
    "chess",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);

  // Derived
  const phase = useMemo<MatchPhase>(() => {
    if (mode === "CPU") return "PLAYING";
    if (!dbRoom || internalSearching) return "SEARCHING";
    if (dbPlayers.length < 2) return "SEARCHING";
    if (dbRoom.status === "FINISHED") return "RESULT";
    return "PLAYING";
  }, [mode, dbRoom, internalSearching, dbPlayers.length]);

  const currentChess = useMemo(() => {
    if (mode === "CPU") return localGame;
    return new Chess(dbRoom?.state?.fen || undefined);
  }, [mode, localGame, dbRoom?.state?.fen]);

  const myColor = useMemo(() => {
    if (mode === "CPU") return "w";
    const me = dbPlayers.find((p) => p.user_id === userId);
    return me?.is_host ? "w" : "b";
  }, [mode, dbPlayers, userId]);

  const lastMove = useMemo(() => {
    if (mode === "CPU") return localLastMove;
    return dbRoom?.state?.lastMove || null;
  }, [mode, localLastMove, dbRoom?.state?.lastMove]);

  // Initialize Multiplayer Board
  useEffect(() => {
    if (
      dbRoom &&
      mode === "ONLINE" &&
      dbPlayers.length === 2 &&
      !dbRoom.state?.fen &&
      dbRoom.host_id === userId
    ) {
      updateRoomState({
        fen: new Chess().fen(),
        lastMove: null,
        history: [],
        scores: {
          [dbPlayers[0].user_id]: 0,
          [dbPlayers[1].user_id]: 0,
        },
      });
    }
  }, [dbRoom, mode, userId, dbPlayers, updateRoomState]);

  const handleMove = useCallback(
    (from: string, to: string) => {
      if (currentChess.isGameOver()) return;

      // Check turn
      if (mode === "ONLINE" && currentChess.turn() !== myColor) return;
      if (mode === "CPU" && currentChess.turn() !== "w") return;

      try {
        const move = currentChess.move({ from, to, promotion: "q" });
        if (move) {
          if (mode === "CPU") {
            setLocalGame(new Chess(currentChess.fen())); // Trigger re-render
            setLocalLastMove({ from, to });
          } else {
            updateRoomState({
              fen: currentChess.fen(),
              lastMove: { from, to },
              history: currentChess.history(),
            });
            if (currentChess.isGameOver()) updateRoomStatus("FINISHED");
          }
        }
      } catch (e) {
        console.log("Invalid move", e);
      }
    },
    [currentChess, mode, myColor, updateRoomState, updateRoomStatus],
  );

  // CPU logic
  useEffect(() => {
    if (
      mode === "CPU" &&
      currentChess.turn() === "b" &&
      !currentChess.isGameOver()
    ) {
      const timer = setTimeout(() => {
        const move = getBestMove(currentChess, difficulty);
        if (move) {
          currentChess.move(move);
          setLocalGame(new Chess(currentChess.fen()));
          setLocalLastMove({ from: move.from, to: move.to });
        }
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [mode, currentChess, difficulty]);

  const opponent = useMemo(() => {
    if (mode !== "ONLINE") return null;
    return dbPlayers.find((p) => p.user_id !== userId) || null;
  }, [mode, dbPlayers, userId]);

  if (!mode) {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-nexus-dark min-h-[85vh]">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-9xl font-black italic tracking-tighter bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent uppercase"
        >
          CHESS
        </motion.h1>

        <div className="w-full max-w-xl space-y-10 bg-white/5 p-12 rounded-[3rem] border border-white/10 backdrop-blur-xl shadow-2xl">
          <div>
            <label className="block text-xs font-black text-gray-500 mb-4 uppercase tracking-[0.3em] text-center">
              Bot Intelligence Level
            </label>
            <div className="grid grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((d) => (
                <button
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`py-4 rounded-2xl border-2 font-black text-xl transition-all ${difficulty === d ? "bg-nexus-blue border-nexus-blue text-white shadow-[0_0_20px_rgba(0,100,255,0.4)]" : "bg-white/5 border-white/5 text-gray-500 hover:border-white/20 hover:text-gray-300"}`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <button
              onClick={() => setMode("CPU")}
              className="group relative p-10 bg-white/5 hover:bg-white/10 border border-white/10 rounded-3xl flex flex-col items-center gap-4 transition-all overflow-hidden"
            >
              <div className="absolute inset-0 bg-linear-to-tr from-nexus-blue/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <span className="text-5xl relative z-10">🤖</span>
              <span className="font-black text-lg uppercase tracking-widest relative z-10">
                Local CPU
              </span>
            </button>
            <button
              onClick={() => {
                setMode("ONLINE");
                setInternalSearching(true);
                findOrCreateMatch().then(() => setInternalSearching(false));
              }}
              className="group relative p-10 bg-white/5 hover:bg-white/10 border border-white/10 rounded-3xl flex flex-col items-center gap-4 transition-all overflow-hidden"
            >
              <div className="absolute inset-0 bg-linear-to-tr from-nexus-violet/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <span className="text-5xl relative z-10">🌐</span>
              <span className="font-black text-lg uppercase tracking-widest relative z-10">
                Online Battle
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "SEARCHING") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-12">
        <div className="w-32 h-32 border-8 border-nexus-blue border-t-transparent rounded-full animate-spin shadow-[0_0_50px_rgba(0,100,255,0.2)]" />
        <h2 className="text-6xl font-black italic tracking-tighter animate-pulse uppercase">
          Syncing Multiverse...
        </h2>
        <button
          onClick={() => setMode(null)}
          className="text-gray-500 hover:text-white uppercase font-black tracking-widest text-sm underline underline-offset-8 decoration-white/10"
        >
          Cancel Sequence
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 sm:gap-12 py-6 sm:py-12 px-4 sm:px-8 max-w-[1800px] mx-auto w-full min-h-[90vh]">
      <div className="w-full flex flex-col sm:flex-row justify-between items-center bg-white/5 p-4 sm:p-8 rounded-2xl sm:rounded-[2.5rem] border border-white/10 backdrop-blur-3xl shadow-2xl relative overflow-hidden gap-4 sm:gap-0">
        <button
          onClick={() => setMode(null)}
          className="text-gray-500 hover:text-white font-black uppercase tracking-tighter text-[10px] sm:text-sm z-10 self-start sm:self-auto"
        >
          ← EXIT SESSION
        </button>

        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-12 z-10 w-full sm:w-auto">
          {/* My Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
              {myColor === "w" ? "White" : "Black"} (You)
            </span>
            <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[120px] sm:max-w-[150px]">
              {username}
            </span>
            <span className="text-2xl sm:text-3xl font-black italic text-nexus-blue mt-1">
              {dbRoom?.state?.scores?.[userId] || 0}
            </span>
          </div>

          <div className="flex items-center gap-4 sm:gap-8">
            <div className="h-8 sm:h-12 w-px bg-white/10" />
            <div className="flex flex-col items-center">
              <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
                CURRENT TURN
              </span>
              <div
                className={`px-6 sm:px-8 py-1 sm:py-2 rounded-full font-black italic text-base sm:text-xl shadow-2xl transition-all ${currentChess.turn() === "w" ? "bg-white text-black scale-110" : "bg-neutral-800 text-white border border-white/20 opacity-50 scale-90"}`}
              >
                {currentChess.turn() === "w" ? "WHITE" : "BLACK"}
              </div>
            </div>
            <div className="h-8 sm:h-12 w-px bg-white/10" />
          </div>

          {/* Opponent Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
              {myColor === "w" ? "Black" : "White"}
            </span>
            <span className="text-xs sm:text-sm font-bold text-gray-400 truncate max-w-[120px] sm:max-w-[150px]">
              {opponent?.username ||
                (mode === "CPU" ? "STARK BOT" : "Searching...")}
            </span>
            <span className="text-2xl sm:text-3xl font-black italic text-white/40 mt-1">
              {opponent ? dbRoom?.state?.scores?.[opponent.user_id] || 0 : "-"}
            </span>
          </div>
        </div>

        <div className="text-white/10 font-black italic uppercase text-[8px] sm:text-xs z-10 self-end sm:self-auto">
          Room: {dbRoom?.code || "Local"}
        </div>
      </div>

      <div className="w-full flex-1 flex items-center justify-center relative">
        {/* Subtle Background Markings */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[40rem] font-black text-white/2 select-none pointer-events-none italic tracking-tighter">
          CHESS
        </div>

        <div className="w-full max-w-[850px] aspect-square transform scale-110">
          <ChessBoard
            chess={currentChess}
            board={currentChess.board()}
            onMove={handleMove}
            turn={currentChess.turn()}
            myColor={myColor}
            lastMove={lastMove}
            disabled={mode === "ONLINE" && dbPlayers.length < 2}
          />
        </div>
      </div>

      <AnimatePresence>
        {currentChess.isGameOver() && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center z-50 p-10"
          >
            <motion.div
              initial={{ scale: 0.8, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              className="text-center"
            >
              <h2 className="text-[12rem] font-black italic mb-4 uppercase tracking-tighter leading-none bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent">
                CHECKMATE
              </h2>
              <p className="text-3xl font-bold text-gray-500 uppercase tracking-[0.5em] mb-12">
                Session Objective Concluded
              </p>
              <button
                onClick={() => setMode(null)}
                className="px-20 py-8 bg-white text-black font-black rounded-3xl hover:scale-110 transition-transform uppercase tracking-widest text-2xl shadow-4xl shadow-white/10 italic"
              >
                Return to Throne Room
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
