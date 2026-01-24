"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  BigBoard,
  getInitialBoard,
  isValidMove,
  checkWinner,
  Player,
  WinState,
} from "@/lib/ultimate-tic-tac-toe/logic";
import { getBestMove } from "@/lib/ultimate-tic-tac-toe/cpu";
import { UltimateBoard } from "./UltimateBoard";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import { motion, AnimatePresence } from "framer-motion";

type GameMode = "CPU" | "ONLINE" | null;

interface UltimateTicTacToeRoomState extends Record<string, unknown> {
  mainBoard: BigBoard;
  activeBoard: number | null;
  isXNext: boolean;
  winner: WinState;
}

import { getPersistentGuestId } from "@/lib/multiplayer/identity";

export default function UltimateTicTacToeGame() {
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
  const [localBoard, setLocalBoard] = useState(getInitialBoard());
  const [localActive, setLocalActive] = useState<number | null>(null);
  const [localIsXNext, setLocalIsXNext] = useState(true);
  const [localWinner, setLocalWinner] = useState<WinState>(null);

  // Multiplayer
  const {
    room: dbRoom,
    players: dbPlayers,
    onlineCount,
    findOrCreateMatch,
    updateRoomState,
    updateRoomStatus,
  } = useSupabaseGame<UltimateTicTacToeRoomState, Record<string, unknown>>(
    "ultimatetictactoe",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);

  // Derived
  const phase = useMemo(() => {
    if (mode === "CPU") return "PLAYING";
    if (!dbRoom) return internalSearching ? "SEARCHING" : "HUB";
    return "PLAYING";
  }, [mode, dbRoom, internalSearching]);

  const board = useMemo(
    () =>
      mode === "CPU"
        ? localBoard
        : dbRoom?.state?.mainBoard || getInitialBoard(),
    [mode, localBoard, dbRoom?.state?.mainBoard],
  );
  const activeBoard = useMemo(
    () =>
      mode === "CPU"
        ? localActive
        : (dbRoom?.state?.activeBoard as number | null),
    [mode, localActive, dbRoom?.state?.activeBoard],
  );
  const isXNext = useMemo(
    () =>
      mode === "CPU"
        ? localIsXNext
        : ((dbRoom?.state?.isXNext as boolean) ?? true),
    [mode, localIsXNext, dbRoom?.state?.isXNext],
  );
  const winner = useMemo(
    () => (mode === "CPU" ? localWinner : (dbRoom?.state?.winner as WinState)),
    [mode, localWinner, dbRoom?.state?.winner],
  );

  const mySymbol = useMemo(() => {
    if (mode === "CPU") return "X";
    const me = dbPlayers.find((p) => p.user_id === userId);
    return me?.is_host ? "X" : "O";
  }, [mode, dbPlayers, userId]);

  const opponent = useMemo(() => {
    if (mode !== "ONLINE") return null;
    return dbPlayers.find((p) => p.user_id !== userId) || null;
  }, [mode, dbPlayers, userId]);

  // Initialize Multiplayer Board
  useEffect(() => {
    if (
      dbRoom &&
      mode === "ONLINE" &&
      dbRoom.host_id === userId &&
      !dbRoom.state?.mainBoard
    ) {
      updateRoomState({
        mainBoard: getInitialBoard(),
        activeBoard: null,
        isXNext: true,
        winner: null,
      });
    }
  }, [dbRoom, mode, userId, updateRoomState]);

  const handleMove = useCallback(
    (bigIdx: number, smallIdx: number) => {
      if (winner) return;
      if (!isValidMove(board, activeBoard, bigIdx, smallIdx)) return;

      const currentPlayer = isXNext ? "X" : "O";
      if (mode === "ONLINE" && currentPlayer !== mySymbol) return;

      const newBoard = board.map((small, bIdx) => {
        if (bIdx !== bigIdx) return small;
        const newSmall = [...small];
        newSmall[smallIdx] = currentPlayer;
        return newSmall;
      });

      const smallWinner = checkWinner(newBoard[bigIdx]);
      const nextActive = smallWinner !== null ? null : smallIdx;

      const bigWinners = newBoard.map((s) => checkWinner(s));
      const gameWinner = checkWinner(bigWinners as (Player | null)[]);

      if (mode === "CPU") {
        setLocalBoard(newBoard);
        setLocalActive(nextActive);
        setLocalIsXNext(!isXNext);
        setLocalWinner(gameWinner);
      } else {
        updateRoomState({
          mainBoard: newBoard,
          activeBoard: nextActive,
          isXNext: !isXNext,
          winner: gameWinner,
        } as Partial<UltimateTicTacToeRoomState>);
        if (gameWinner) updateRoomStatus("FINISHED");
      }
    },
    [
      board,
      activeBoard,
      isXNext,
      winner,
      mode,
      mySymbol,
      updateRoomState,
      updateRoomStatus,
    ],
  );

  // CPU logic
  useEffect(() => {
    if (mode === "CPU" && !isXNext && !winner) {
      const timer = setTimeout(() => {
        const move = getBestMove(board, activeBoard, "O");
        if (move.bigIdx !== -1) handleMove(move.bigIdx, move.smallIdx);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [mode, isXNext, winner, board, activeBoard, handleMove]);

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-nexus-dark min-h-[85vh]">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-6xl sm:text-[10rem] font-black italic tracking-tighter bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent uppercase text-center leading-[0.8]"
        >
          ULTIMATE <br />{" "}
          <span className="text-4xl sm:text-7xl">TIC TAC TOE</span>
        </motion.h1>

        <div className="flex flex-col md:flex-row gap-8 sm:gap-12 pt-6 sm:pt-10 w-full max-w-5xl px-4">
          <button
            onClick={() => setMode("CPU")}
            className="group relative flex-1 px-8 sm:px-20 py-8 sm:py-12 bg-white/5 border border-white/10 rounded-2xl sm:rounded-[3rem] hover:bg-white/10 transition-all font-black text-2xl sm:text-4xl italic text-nexus-blue overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-nexus-blue/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10 text-center">
              <div>VS CPU</div>
              <div className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest mt-2">
                Neural Network Battle
              </div>
            </div>
          </button>
          <button
            onClick={() => {
              setMode("ONLINE");
              setInternalSearching(true);
              findOrCreateMatch().then(() => setInternalSearching(false));
            }}
            className="group relative flex-1 px-8 sm:px-20 py-8 sm:py-12 bg-white/5 border border-white/10 rounded-2xl sm:rounded-[3rem] hover:bg-white/10 transition-all font-black text-2xl sm:text-4xl italic text-nexus-violet overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-nexus-violet/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10 text-center">
              <div>ONLINE</div>
              <div className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest mt-2">
                {onlineCount} Players Active
              </div>
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (phase === "SEARCHING")
    return (
      <div className="flex flex-col items-center justify-center min-h-[85vh] gap-12 text-center p-12">
        <div className="w-32 h-32 border-8 border-nexus-blue border-t-transparent rounded-full animate-spin shadow-[0_0_50px_rgba(0,210,255,0.2)]" />
        <h2 className="text-6xl font-black italic tracking-tighter animate-pulse uppercase">
          Syncing Multiverse...
        </h2>
        <button
          onClick={() => setMode(null)}
          className="text-gray-500 hover:text-white uppercase font-black tracking-widest text-sm z-10 underline underline-offset-8 decoration-white/20"
        >
          Cancel Sequence
        </button>
      </div>
    );

  return (
    <div className="flex flex-col items-center gap-4 sm:gap-12 py-4 sm:py-12 px-4 sm:px-8 max-w-[2000px] mx-auto w-full min-h-[95vh]">
      {/* Header with opponent info */}
      <div className="w-full flex flex-col sm:flex-row justify-between items-center bg-white/5 p-4 sm:p-8 rounded-2xl sm:rounded-[3rem] border border-white/10 backdrop-blur-3xl shadow-4xl relative overflow-hidden gap-4 sm:gap-0">
        <button
          onClick={() => setMode(null)}
          className="text-gray-500 hover:text-white font-black text-[8px] sm:text-[10px] uppercase italic tracking-[0.3em] z-10 transition-colors self-start sm:self-auto"
        >
          ← EXIT ARENA
        </button>

        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-12 z-10 w-full sm:w-auto">
          {/* My Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
              {mySymbol === "X" ? "X" : "O"} (You)
            </span>
            <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[100px] sm:max-w-[120px]">
              {username}
            </span>
          </div>

          <div className="flex items-center gap-4 sm:gap-8">
            <div className="h-8 sm:h-12 w-px bg-white/10" />
            <div className="flex flex-col items-center">
              <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
                CURRENT TURN
              </span>
              <div
                className={`px-6 sm:px-10 py-1 sm:py-2 rounded-full font-black italic text-base sm:text-xl transition-all duration-500 ${isXNext ? "bg-nexus-cyan text-black scale-110 shadow-[0_0_30px_rgba(0,210,255,0.4)]" : "bg-nexus-violet text-white scale-110 shadow-[0_0_30px_rgba(139,92,246,0.4)]"}`}
              >
                {isXNext ? "X'S STRIKE" : "O'S STRIKE"}
              </div>
            </div>
            <div className="h-8 sm:h-12 w-px bg-white/10" />
          </div>

          {/* Opponent Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
              {mySymbol === "X" ? "O" : "X"}
            </span>
            <span className="text-xs sm:text-sm font-bold text-gray-400 truncate max-w-[100px] sm:max-w-[120px]">
              {opponent?.username || (mode === "CPU" ? "CPU" : "Searching...")}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center sm:items-end gap-2 z-10 order-3 sm:order-0">
          <div className="text-white/10 font-black italic uppercase text-[8px] sm:text-xs">
            Room: {dbRoom?.code || "Local"}
          </div>
        </div>
      </div>

      {/* Game Board */}
      <div className="flex-1 w-full flex items-center justify-center relative">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[35rem] font-black text-white/2 select-none pointer-events-none italic tracking-tighter uppercase leading-none">
          ULTIMATE
        </div>

        <div className="w-full max-w-[950px] transform scale-110 shadow-4xl rounded-3xl overflow-hidden border border-white/5">
          <UltimateBoard
            board={board}
            onMove={handleMove}
            activeSquare={activeBoard}
            disabled={
              isXNext
                ? mySymbol !== "X"
                : mySymbol !== "O" ||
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
            className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center z-50 p-10"
          >
            <motion.div
              initial={{ scale: 0.8, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              className="text-center"
            >
              <h2 className="text-[12rem] font-black italic mb-4 uppercase tracking-tighter leading-none bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent">
                {winner === "DRAW" ? "GRIDLOCKED" : `${winner} ASCENDS`}
              </h2>
              <p className="text-4xl font-bold text-gray-500 uppercase tracking-[0.6em] mb-16 italic font-mono">
                Hierarchy Recalibration Complete
              </p>
              <button
                onClick={() => setMode(null)}
                className="px-24 py-10 bg-white text-black font-black rounded-3xl hover:bg-nexus-blue hover:text-white hover:scale-110 transition-all uppercase tracking-[0.3em] text-3xl shadow-4xl shadow-white/5 italic"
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
