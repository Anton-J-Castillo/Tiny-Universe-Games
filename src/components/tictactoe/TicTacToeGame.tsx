"use client";

import React, { useState, useCallback, useEffect, useMemo } from "react";
import { TicTacToeBoard } from "./TicTacToeBoard";
import {
  getCPUMove,
  checkWinner,
  Board,
  Player,
  Difficulty,
} from "@/lib/tictactoe/cpuLogic";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";

type GameMode = "CPU" | "ONLINE" | null;

interface TicTacToeRoomState extends Record<string, unknown> {
  board: Board;
  isXNext: boolean;
  winner: Player | "Draw" | null;
  seriesScore: Record<string, number>;
}

import { getPersistentGuestId } from "@/lib/multiplayer/identity";

export default function TicTacToeGame() {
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
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");

  // Local Game State (for CPU mode)
  const [localBoard, setLocalBoard] = useState<Board>(Array(9).fill(null));
  const [localXNext, setLocalXNext] = useState(true);
  const [localWinner, setLocalWinner] = useState<Player | "Draw" | null>(null);

  // Multiplayer Game State
  const {
    room: dbRoom,
    players: dbPlayers,
    findOrCreateMatch,
    updateRoom,
    updateRoomState,
    updateRoomStatus,
  } = useSupabaseGame<TicTacToeRoomState, Record<string, unknown>>(
    "tictactoe",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);

  // Derived State
  const phase = useMemo(() => {
    if (mode === "CPU") return "PLAYING";
    if (!dbRoom || internalSearching) return "SEARCHING";
    // If room is already in PLAYING or FINISHED state, don't revert to SEARCHING
    if (dbRoom.status === "PLAYING" || dbRoom.status === "FINISHED")
      return "PLAYING";
    if (dbPlayers.length < 2) return "SEARCHING";
    return "PLAYING";
  }, [mode, dbRoom, internalSearching, dbPlayers.length]);

  // AUTO-EXIT: Return to hub if opponent leaves mid-game
  useEffect(() => {
    if (
      mode === "ONLINE" &&
      dbRoom &&
      dbRoom.status === "PLAYING" &&
      !internalSearching &&
      dbPlayers.length < 2
    ) {
      console.log("[TicTacToe] Opponent left. Returning to hub.");
      const timer = setTimeout(() => setMode(null), 0);
      return () => clearTimeout(timer);
    }
  }, [mode, dbRoom, internalSearching, dbPlayers.length]);

  const board = useMemo(() => {
    if (mode === "CPU") return localBoard;
    return (dbRoom?.state?.board as Board) || Array(9).fill(null);
  }, [mode, localBoard, dbRoom?.state?.board]);

  const isXNext = useMemo(() => {
    if (mode === "CPU") return localXNext;
    return (dbRoom?.state?.isXNext as boolean) ?? true;
  }, [mode, localXNext, dbRoom?.state?.isXNext]);

  const winner = useMemo(() => {
    if (mode === "CPU") return localWinner;
    return (dbRoom?.state?.winner as Player | "Draw" | null) ?? null;
  }, [mode, localWinner, dbRoom?.state?.winner]);

  const mySymbol = useMemo(() => {
    if (mode === "CPU") return "X";
    if (!dbRoom || !dbPlayers) return null;
    const me = dbPlayers.find((p) => p.user_id === userId);
    return me?.is_host ? "X" : "O";
  }, [mode, dbRoom, dbPlayers, userId]);

  // Initialize Multiplayer Board
  if (
    dbRoom &&
    mode === "ONLINE" &&
    dbPlayers.length === 2 &&
    dbRoom.status === "LOBBY" &&
    !dbRoom.state?.board &&
    dbRoom.host_id === userId
  ) {
    updateRoom({
      status: "PLAYING",
      state: {
        board: Array(9).fill(null),
        isXNext: true,
        winner: null,
        scores: {
          [dbPlayers[0].user_id]: 0,
          [dbPlayers[1].user_id]: 0,
        },
      },
    });
  }

  const applyMove = useCallback(
    (index: number, player: Player) => {
      if (mode === "CPU") {
        setLocalBoard((prev) => {
          const next = [...prev];
          next[index] = player;
          const result = checkWinner(next);
          if (result) setLocalWinner(result);
          return next;
        });
        setLocalXNext((prev) => !prev);
      } else {
        const nextBoard = [...board];
        nextBoard[index] = player;
        const result = checkWinner(nextBoard);
        updateRoomState({
          board: nextBoard,
          isXNext: !isXNext,
          winner: result || null,
        });
        if (result) updateRoomStatus("FINISHED");
      }
    },
    [mode, board, isXNext, updateRoomState, updateRoomStatus],
  );

  // CPU Move logic
  useEffect(() => {
    if (mode === "CPU" && !isXNext && !winner) {
      const timer = setTimeout(() => {
        const move = getCPUMove(board, "O", difficulty);
        if (move !== -1) {
          applyMove(move, "O");
        }
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [mode, board, isXNext, winner, difficulty, applyMove]);

  const handleSquareClick = (index: number) => {
    if (board[index] || winner) return;

    const currentPlayer = isXNext ? "X" : "O";
    if (currentPlayer !== mySymbol) return;

    applyMove(index, currentPlayer);
  };

  const resetGame = () => {
    if (mode === "CPU") {
      setLocalBoard(Array(9).fill(null));
      setLocalXNext(true);
      setLocalWinner(null);
    } else {
      updateRoomState({
        board: Array(9).fill(null),
        isXNext: true,
        winner: null,
      });
      updateRoomStatus("LOBBY");
    }
  };

  const opponent = useMemo(() => {
    if (mode !== "ONLINE") return null;
    return dbPlayers.find((p) => p.user_id !== userId) || null;
  }, [mode, dbPlayers, userId]);

  const startOnline = async () => {
    setInternalSearching(true);
    setMode("ONLINE");
    await findOrCreateMatch();
    setInternalSearching(false);
  };

  if (!mode) {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-background min-h-[85vh]">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-6xl sm:text-9xl font-black italic tracking-tighter text-foreground uppercase text-center"
        >
          TIC TAC TOE
        </motion.h1>

        <div className="w-full max-w-xl space-y-10 bg-card p-12 rounded-[3.5rem] border-4 border-border shadow-xl overflow-hidden relative">
          <div>
            <label className="block text-xs font-black text-muted-foreground mb-6 uppercase tracking-[0.4em] text-center">
              Bot Intelligence Level
            </label>
            <div className="grid grid-cols-3 gap-4">
              {(["Easy", "Medium", "Hard"] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`py-4 rounded-2xl border-2 font-black text-sm uppercase tracking-widest transition-all ${
                    difficulty === d
                      ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan shadow-[0_0_20px_rgba(0,210,255,0.3)] scale-105"
                      : "bg-muted/30 border-border text-muted-foreground hover:border-foreground/20 hover:text-foreground"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
            <button
              onClick={() => setMode("CPU")}
              className="group relative p-8 sm:p-12 bg-muted/30 hover:bg-muted/50 border border-border rounded-3xl flex flex-col items-center gap-4 transition-all overflow-hidden"
            >
              <div className="absolute inset-0 bg-linear-to-tr from-nexus-cyan/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <span className="text-4xl sm:text-5xl relative z-10">🤖</span>
              <span className="font-black text-base sm:text-lg uppercase tracking-widest relative z-10 text-foreground">
                Local CPU
              </span>
            </button>
            <button
              onClick={startOnline}
              className="group relative p-8 sm:p-12 bg-muted/30 hover:bg-muted/50 border border-border rounded-3xl flex flex-col items-center gap-4 transition-all overflow-hidden"
            >
              <div className="absolute inset-0 bg-linear-to-tr from-nexus-violet/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <span className="text-4xl sm:text-5xl relative z-10">🌐</span>
              <span className="font-black text-base sm:text-lg uppercase tracking-widest relative z-10 text-foreground">
                Global Arena
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "SEARCHING") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[85vh] gap-12 text-center p-12">
        <div className="w-32 h-32 border-8 border-nexus-cyan border-t-transparent rounded-full animate-spin shadow-[0_0_50px_rgba(0,210,255,0.2)]" />
        <h2 className="text-6xl font-black italic tracking-tighter animate-pulse uppercase">
          {dbPlayers.length >= 2 ? "Match Found!" : "Searching Multiverse..."}
        </h2>
        <button
          onClick={() => setMode(null)}
          className="text-gray-500 hover:text-white uppercase font-black tracking-widest text-sm z-10 underline underline-offset-8 decoration-white/20"
        >
          Cancel Sequence
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-8 sm:gap-12 py-8 sm:py-20 px-4 sm:px-6 bg-background text-foreground min-h-screen">
      <div className="w-full flex flex-col sm:flex-row justify-between items-center bg-card p-4 sm:p-8 rounded-2xl sm:rounded-[3rem] border-4 border-border shadow-xl relative overflow-hidden gap-4 sm:gap-0">
        <button
          onClick={() => setMode(null)}
          className="text-muted-foreground hover:text-foreground font-black text-[8px] sm:text-[10px] uppercase italic tracking-[0.3em] z-10 transition-colors self-start sm:self-auto"
        >
          ← EXIT SESSION
        </button>

        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-12 z-10 w-full sm:w-auto">
          {/* My Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">
              {mySymbol === "X" ? "X" : "O"} (You)
            </span>
            <span className="text-xs sm:text-sm font-bold text-foreground truncate max-w-[100px] sm:max-w-[120px]">
              {username}
            </span>
            <span className="text-2xl sm:text-3xl font-black italic text-nexus-cyan mt-1">
              {(dbRoom?.state?.scores as Record<string, number>)?.[userId] || 0}
            </span>
          </div>

          <div className="flex items-center gap-4 sm:gap-8">
            <div className="h-8 sm:h-12 w-px bg-border" />
            <div className="flex flex-col items-center">
              <span className="text-[8px] sm:text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">
                CURRENT TURN
              </span>
              <div
                className={`px-6 sm:px-10 py-1 sm:py-2 rounded-full font-black italic text-base sm:text-xl transition-all duration-500 ${isXNext ? "bg-nexus-cyan text-black scale-110 shadow-[0_0_30px_rgba(0,210,255,0.4)]" : "bg-nexus-violet text-white scale-110 shadow-[0_0_30px_rgba(139,92,246,0.4)]"}`}
              >
                {isXNext ? "X'S STRIKE" : "O'S STRIKE"}
              </div>
            </div>
            <div className="h-8 sm:h-12 w-px bg-border" />
          </div>

          {/* Opponent Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">
              {mySymbol === "X" ? "O" : "X"}
            </span>
            <span className="text-xs sm:text-sm font-bold text-muted-foreground truncate max-w-[100px] sm:max-w-[120px]">
              {opponent?.username || (mode === "CPU" ? "CPU" : "Searching...")}
            </span>
            <span className="text-2xl sm:text-3xl font-black italic text-foreground/40 mt-1">
              {opponent
                ? (dbRoom?.state?.scores as Record<string, number>)?.[
                    opponent.user_id
                  ] || 0
                : "-"}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center sm:items-end gap-2 z-10 order-3 sm:order-0">
          <div className="text-foreground/10 font-black italic uppercase text-[8px] sm:text-xs">
            Room: {dbRoom?.code || "Local"}
          </div>
        </div>
      </div>

      <div className="flex-1 w-full flex items-center justify-center p-4">
        <div className="relative w-full max-w-[500px] aspect-square flex items-center justify-center">
          <div className="relative z-10 w-full">
            <TicTacToeBoard
              board={board}
              onSquareClick={handleSquareClick}
              winningLine={null}
              disabled={
                isXNext
                  ? mySymbol !== "X"
                  : mySymbol !== "O" ||
                    (mode === "ONLINE" && dbPlayers.length < 2)
              }
            />
          </div>
        </div>
      </div>

      <AnimatePresence>
        {winner && (
          <motion.div
            initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
            animate={{ opacity: 1, backdropFilter: "blur(40px)" }}
            className="fixed inset-0 bg-background/85 flex flex-col items-center justify-center z-50 p-10"
          >
            <motion.div
              initial={{ scale: 0.8, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              className="text-center"
            >
              <h2 className="text-[14rem] font-black italic mb-4 uppercase tracking-tighter leading-none bg-linear-to-b from-foreground to-foreground/20 bg-clip-text text-transparent drop-shadow-4xl">
                {winner === "Draw" ? "GRIDLOCKED" : `${winner} DOMINATES`}
              </h2>
              <p className="text-4xl font-bold text-muted-foreground uppercase tracking-[0.5em] mb-16 italic">
                Sequence Termination Complete
              </p>
              <button
                onClick={resetGame}
                className="px-24 py-10 bg-foreground text-background font-black rounded-3xl hover:bg-nexus-cyan hover:text-white hover:scale-110 transition-all uppercase tracking-[0.3em] text-3xl shadow-4xl shadow-foreground/5 italic"
              >
                RE-DEPLOY UNIT
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
