"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import {
  createEmptyBoard,
  dropDisc,
  checkWinner,
  getBestMove,
} from "@/lib/connectfour/logic";
import { ConnectFourBoard } from "./ConnectFourBoard";
import { motion, AnimatePresence } from "framer-motion";

type GameMode = "CPU" | "ONLINE" | null;
type PlayerColor = "R" | "Y";

interface ConnectFourRoomState extends Record<string, unknown> {
  board: ("R" | "Y" | null)[][];
  currentPlayer: PlayerColor;
  winner: PlayerColor | "Draw" | null;
  scores: Record<string, number>;
}

import { getPersistentGuestId } from "@/lib/multiplayer/identity";

export default function ConnectFourGame() {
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
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">(
    "Medium",
  );

  // Local State
  const [localBoard, setLocalBoard] = useState(createEmptyBoard());
  const [localTurn, setLocalTurn] = useState<PlayerColor>("R");
  const [localWinner, setLocalWinner] = useState<PlayerColor | "Draw" | null>(
    null,
  );

  // Multiplayer
  const {
    room: dbRoom,
    players: dbPlayers,
    findOrCreateMatch,
    updateRoomState,
    updateRoomStatus,
  } = useSupabaseGame<ConnectFourRoomState, Record<string, unknown>>(
    "connectfour",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);

  // Derived
  const phase = useMemo(() => {
    if (mode === "CPU") return "PLAYING";
    if (!dbRoom || internalSearching) return "SEARCHING";
    if (dbPlayers.length < 2) return "SEARCHING";
    return "PLAYING";
  }, [mode, dbRoom, internalSearching, dbPlayers.length]);

  const board = useMemo(
    () =>
      mode === "CPU" ? localBoard : dbRoom?.state?.board || createEmptyBoard(),
    [mode, localBoard, dbRoom?.state?.board],
  );
  const currentPlayer = useMemo(
    () => (mode === "CPU" ? localTurn : dbRoom?.state?.currentPlayer || "R"),
    [mode, localTurn, dbRoom?.state?.currentPlayer],
  );
  const winner = useMemo(
    () => (mode === "CPU" ? localWinner : dbRoom?.state?.winner || null),
    [mode, localWinner, dbRoom?.state?.winner],
  );

  const mySymbol = useMemo(() => {
    if (mode === "CPU") return "R";
    const me = dbPlayers.find((p) => p.user_id === userId);
    return me?.is_host ? "R" : "Y";
  }, [mode, dbPlayers, userId]);

  // Initialize Multiplayer Board
  useEffect(() => {
    if (
      dbRoom &&
      mode === "ONLINE" &&
      dbPlayers.length === 2 &&
      !dbRoom.state?.board &&
      dbRoom.host_id === userId
    ) {
      updateRoomState({
        board: createEmptyBoard(),
        currentPlayer: "R",
        winner: null,
        scores: {
          [dbPlayers[0].user_id]: 0,
          [dbPlayers[1].user_id]: 0,
        },
      });
    }
  }, [dbRoom, mode, userId, dbPlayers, updateRoomState]);

  const handleMove = useCallback(
    (col: number) => {
      if (winner || currentPlayer !== mySymbol) return;

      const newBoard = dropDisc(board, col, currentPlayer);
      if (!newBoard) return;

      const winResult = checkWinner(newBoard);
      const nextPlayer = currentPlayer === "R" ? "Y" : "R";

      if (mode === "CPU") {
        setLocalBoard(newBoard);
        if (winResult) setLocalWinner(winResult);
        else setLocalTurn(nextPlayer);
      } else {
        updateRoomState({
          board: newBoard,
          currentPlayer: nextPlayer,
          winner: winResult || null,
        });
        if (winResult) updateRoomStatus("FINISHED");
      }
    },
    [
      board,
      currentPlayer,
      winner,
      mySymbol,
      mode,
      updateRoomState,
      updateRoomStatus,
    ],
  );

  // CPU Turn
  useEffect(() => {
    if (mode === "CPU" && currentPlayer === "Y" && !winner) {
      const timer = setTimeout(() => {
        const bestMove = getBestMove(board, "Y", difficulty);
        const newBoard = dropDisc(board, bestMove, "Y");
        if (newBoard) {
          setLocalBoard(newBoard);
          const winResult = checkWinner(newBoard);
          if (winResult) setLocalWinner(winResult);
          else setLocalTurn("R");
        }
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [mode, currentPlayer, winner, board, difficulty]);

  const opponent = useMemo(() => {
    if (mode !== "ONLINE") return null;
    return dbPlayers.find((p) => p.user_id !== userId) || null;
  }, [mode, dbPlayers, userId]);

  if (!mode) {
    return (
      <div className="flex flex-col items-center gap-12 py-20 bg-nexus-dark min-h-[85vh]">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-6xl sm:text-8xl font-black italic tracking-tighter bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent uppercase text-center"
        >
          CONNECT FOUR
        </motion.h1>

        <div className="flex gap-12">
          <button
            onClick={() => setMode("CPU")}
            className="group relative px-20 py-12 bg-white/5 border border-white/10 rounded-[3rem] hover:bg-white/10 transition-all font-black text-4xl italic text-nexus-cyan overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-nexus-cyan/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">VS CPU</div>
            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2 relative z-10">
              Strategic Training
            </div>
          </button>
          <button
            onClick={() => {
              setMode("ONLINE");
              setInternalSearching(true);
              findOrCreateMatch().then(() => setInternalSearching(false));
            }}
            className="group relative px-20 py-12 bg-white/5 border border-white/10 rounded-[3rem] hover:bg-white/10 transition-all font-black text-4xl italic text-blue-500 overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">ONLINE</div>
            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2 relative z-10">
              Cross-Dimensional Battle
            </div>
          </button>
        </div>
      </div>
    );
  }

  // CPU Difficulty Selection Phase
  if (
    mode === "CPU" &&
    phase === "PLAYING" &&
    localBoard[0].every((cell) => cell === null)
  ) {
    return (
      <div className="flex flex-col items-center gap-12 py-20 bg-nexus-dark min-h-[85vh]">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-6xl font-black italic tracking-tighter bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent uppercase"
        >
          SELECT DIFFICULTY
        </motion.h1>

        <div className="w-full max-w-xl space-y-6 bg-white/5 p-12 rounded-[3.5rem] border border-white/10 backdrop-blur-3xl shadow-3xl overflow-hidden relative">
          <div className="absolute top-0 right-0 w-40 h-40 bg-red-500/10 rounded-full blur-[80px] -mr-20 -mt-20" />
          <div className="absolute bottom-0 left-0 w-40 h-40 bg-yellow-500/10 rounded-full blur-[80px] -ml-20 -mb-20" />

          <div className="grid grid-cols-3 gap-4 relative z-10">
            {(["Easy", "Medium", "Hard"] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                className={`py-6 rounded-2xl border-2 font-black text-sm uppercase tracking-widest transition-all ${
                  difficulty === d
                    ? "bg-white text-black border-white shadow-2xl scale-105"
                    : "bg-white/5 border-white/5 text-gray-500 hover:border-white/20 hover:text-gray-300"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="flex gap-4 relative z-10">
            <button
              onClick={() => setMode(null)}
              className="flex-1 py-4 bg-white/5 rounded-2xl border border-white/10 font-black uppercase tracking-widest text-sm hover:bg-white/10 transition-all"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "SEARCHING") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[85vh] gap-12">
        <div className="relative w-40 h-40">
          <div className="absolute inset-0 border-8 border-red-500 border-t-transparent rounded-full animate-spin shadow-[0_0_50px_rgba(239,68,68,0.3)]" />
          <div className="absolute inset-4 border-8 border-yellow-500 border-b-transparent rounded-full animate-spin-slow shadow-[0_0_50px_rgba(234,179,8,0.3)]" />
        </div>
        <h2 className="text-6xl font-black italic tracking-tighter animate-pulse uppercase">
          Scanning Multiverse...
        </h2>
        <button
          onClick={() => setMode(null)}
          className="text-gray-500 hover:text-white uppercase font-black tracking-widest text-sm z-10"
        >
          Cancel Sequence
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 sm:gap-12 py-6 sm:py-12 px-4 sm:px-8 max-w-[1900px] mx-auto w-full min-h-[95vh]">
      <div className="w-full flex flex-col sm:flex-row justify-between items-center bg-white/5 p-4 sm:p-8 rounded-2xl sm:rounded-[3rem] border border-white/10 backdrop-blur-3xl shadow-4xl relative overflow-hidden gap-4 sm:gap-0">
        <div className="absolute inset-0 bg-linear-to-r from-red-500/10 via-transparent to-yellow-500/10 pointer-events-none" />
        <button
          onClick={() => setMode(null)}
          className="text-gray-500 hover:text-white font-black text-[8px] sm:text-[10px] uppercase italic tracking-widest z-10 transition-colors self-start sm:self-auto"
        >
          ← EXIT SESSION
        </button>

        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-16 z-10 w-full sm:w-auto">
          {/* My Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 italic">
              {mySymbol === "R" ? "Red" : "Yellow"} (You)
            </span>
            <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[100px] sm:max-w-[150px]">
              {username}
            </span>
            <span className="text-2xl sm:text-3xl font-black italic text-red-500 mt-1">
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
                className={`px-6 sm:px-10 py-1 sm:py-2 rounded-full font-black italic text-base sm:text-xl transition-all duration-500 ${currentPlayer === "R" ? "bg-red-600 text-white shadow-[0_0_30px_rgba(220,38,38,0.4)]" : "bg-yellow-500 text-black shadow-[0_0_30px_rgba(234,179,8,0.4)]"}`}
              >
                {currentPlayer === "R" ? "RED'S TURN" : "YELLOW'S TURN"}
              </div>
            </div>
            <div className="h-8 sm:h-12 w-px bg-white/10" />
          </div>

          {/* Opponent Info */}
          <div className="flex flex-col items-center text-center sm:text-right">
            <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 italic opacity-50">
              {mySymbol === "R" ? "Yellow" : "Red"}
            </span>
            <span className="text-xs sm:text-sm font-bold text-gray-400 truncate max-w-[100px] sm:max-w-[150px]">
              {opponent?.username || (mode === "CPU" ? "CPU" : "Searching...")}
            </span>
            <span className="text-2xl sm:text-3xl font-black italic text-white/20 mt-1">
              {opponent ? dbRoom?.state?.scores?.[opponent.user_id] || 0 : "-"}
            </span>
          </div>
        </div>

        <div className="text-white/10 font-black italic uppercase text-[8px] sm:text-xs z-10 self-end sm:self-auto">
          Room: {dbRoom?.code || "Local"}
        </div>
      </div>

      <div className="flex-1 w-full flex items-center justify-center relative">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[35rem] font-black text-white/2 select-none pointer-events-none italic tracking-tighter uppercase leading-none">
          GRAVITY
        </div>

        <div className="w-full max-w-[1000px] transform scale-105 perspective-1000">
          <ConnectFourBoard
            board={board}
            onColumnClick={handleMove}
            disabled={
              currentPlayer !== mySymbol ||
              !!winner ||
              (mode === "ONLINE" && dbPlayers.length < 2)
            }
          />
        </div>
      </div>

      <AnimatePresence>
        {winner && (
          <motion.div
            initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
            animate={{ opacity: 1, backdropFilter: "blur(40px)" }}
            className="fixed inset-0 bg-black/80 flex flex-col items-center justify-center z-50 p-10"
          >
            <motion.div
              initial={{ scale: 0.8, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              className="text-center"
            >
              <h2 className="text-[12rem] font-black italic mb-4 uppercase tracking-tighter leading-none bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent drop-shadow-4xl">
                {winner === "Draw"
                  ? "GRIDLOCKED"
                  : `${winner === "R" ? "RED" : "YELLOW"} REIGNS`}
              </h2>
              <p className="text-3xl font-bold text-gray-500 uppercase tracking-[0.5em] mb-12 italic">
                Multiverse Hierarchy Re-established
              </p>
              <button
                onClick={() => setMode(null)}
                className="px-20 py-8 bg-white text-black font-black rounded-3xl hover:bg-nexus-cyan hover:text-white hover:scale-110 transition-all uppercase tracking-[0.2em] text-2xl shadow-4xl shadow-white/10 italic"
              >
                RETURN TO HQ
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
