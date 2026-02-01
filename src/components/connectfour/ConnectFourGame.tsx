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
  rematch_requested_by?: string | null;
  rematch_accepted_by?: string | null;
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
    updateRoom,
    updateRoomState,
    updateRoomStatus,
    requestRematch,
    acceptRematch,
    declineRematch,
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
      console.log("[ConnectFour] Opponent left. Returning to hub.");
      const timer = setTimeout(() => setMode(null), 0);
      return () => clearTimeout(timer);
    }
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
      dbRoom.status === "LOBBY" &&
      !dbRoom.state?.board &&
      dbRoom.host_id === userId
    ) {
      updateRoom({
        status: "PLAYING",
        state: {
          board: createEmptyBoard(),
          currentPlayer: "R",
          winner: null,
          scores: {
            [dbPlayers[0].user_id]: 0,
            [dbPlayers[1].user_id]: 0,
          },
        },
      });
    }
  }, [dbRoom, mode, userId, dbPlayers, updateRoom]);

  // --- Rematch Logic (Host Only) ---
  useEffect(() => {
    const handleRematchTransition = async () => {
      const remitReq = dbRoom?.state?.rematch_requested_by;
      const remitAcc = dbRoom?.state?.rematch_accepted_by;

      if (
        dbRoom &&
        remitAcc &&
        dbRoom.host_id === userId &&
        mode === "ONLINE" &&
        remitAcc !== remitReq
      ) {
        console.log("[ConnectFourGame] Rematch transition triggered by host:", {
          requestedBy: remitReq,
          acceptedBy: remitAcc,
        });

        const prevWinner = dbRoom.state?.winner;
        const currentScores = dbRoom.state?.scores || {};
        const newScores = { ...currentScores };

        // Award points if there was a winner
        if (prevWinner === "R") {
          const redPlayer = dbPlayers.find((p) => p.is_host)?.user_id;
          if (redPlayer) newScores[redPlayer] = (newScores[redPlayer] || 0) + 1;
        } else if (prevWinner === "Y") {
          const yellowPlayer = dbPlayers.find((p) => !p.is_host)?.user_id;
          if (yellowPlayer)
            newScores[yellowPlayer] = (newScores[yellowPlayer] || 0) + 1;
        }

        await updateRoom({
          status: "PLAYING" as const,
          state: {
            ...(dbRoom.state as Record<string, unknown>),
            board: createEmptyBoard(),
            currentPlayer: "R",
            winner: null,
            scores: newScores,
            rematch_requested_by: null,
            rematch_accepted_by: null,
          } as Partial<ConnectFourRoomState>,
        });
      }
    };

    if (dbRoom?.state?.rematch_accepted_by && dbRoom.host_id === userId) {
      handleRematchTransition();
    }
  }, [dbRoom, mode, dbPlayers, userId, updateRoom]);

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
      <div className="flex flex-col items-center gap-12 py-20 bg-background min-h-[85vh]">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-6xl sm:text-8xl font-black italic tracking-tighter text-foreground uppercase text-center"
        >
          CONNECT FOUR
        </motion.h1>

        <div className="flex flex-col sm:flex-row gap-8 sm:gap-12">
          <button
            onClick={() => setMode("CPU")}
            className="group relative px-12 sm:px-20 py-8 sm:py-12 bg-card border-4 border-kid-blue rounded-[3rem] hover:scale-[1.02] transition-all font-black text-3xl sm:text-4xl italic text-kid-blue overflow-hidden shadow-xl"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-nexus-cyan/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">VS CPU</div>
            <div className="text-[10px] sm:text-xs font-bold text-muted-foreground uppercase tracking-widest mt-2 relative z-10">
              Strategic Training
            </div>
          </button>
          <button
            onClick={() => {
              setMode("ONLINE");
              setInternalSearching(true);
              findOrCreateMatch().then(() => setInternalSearching(false));
            }}
            className="group relative px-12 sm:px-20 py-8 sm:py-12 bg-card border-4 border-kid-purple rounded-[3rem] hover:scale-[1.02] transition-all font-black text-3xl sm:text-4xl italic text-kid-purple overflow-hidden shadow-xl"
          >
            <div className="absolute inset-0 bg-linear-to-tr from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">ONLINE</div>
            <div className="text-[10px] sm:text-xs font-bold text-muted-foreground uppercase tracking-widest mt-2 relative z-10">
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
      <div className="flex flex-col items-center gap-12 py-20 bg-background min-h-[85vh]">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-6xl font-black italic tracking-tighter text-foreground uppercase"
        >
          SELECT DIFFICULTY
        </motion.h1>

        <div className="w-full max-w-xl space-y-6 bg-card p-12 rounded-[3.5rem] border-4 border-border shadow-xl overflow-hidden relative">
          <div className="absolute top-0 right-0 w-40 h-40 bg-red-500/10 rounded-full blur-[80px] -mr-20 -mt-20" />
          <div className="absolute bottom-0 left-0 w-40 h-40 bg-yellow-500/10 rounded-full blur-[80px] -ml-20 -mb-20" />

          <div className="grid grid-cols-3 gap-4 relative z-10">
            {(["Easy", "Medium", "Hard"] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                className={`py-6 rounded-2xl border-2 font-black text-sm uppercase tracking-widest transition-all ${
                  difficulty === d
                    ? "bg-foreground text-background border-foreground shadow-2xl scale-105"
                    : "bg-muted/10 border-border text-muted-foreground hover:border-foreground/20 hover:text-foreground"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="flex gap-4 relative z-10">
            <button
              onClick={() => setMode(null)}
              className="flex-1 py-4 bg-muted/20 rounded-2xl border border-border font-black uppercase tracking-widest text-sm hover:bg-muted/30 transition-all text-foreground"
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
          {dbPlayers.length >= 2 ? "Match Found!" : "Scanning Multiverse..."}
        </h2>
        <button
          onClick={() => setMode(null)}
          className="text-muted-foreground hover:text-foreground uppercase font-black tracking-widest text-sm z-10 underline underline-offset-8 decoration-foreground/20"
        >
          Cancel Sequence
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 sm:gap-12 py-6 sm:py-12 px-4 sm:px-8 max-w-[1900px] mx-auto w-full min-h-[95vh] bg-background text-foreground">
      <div className="w-full flex flex-col sm:flex-row justify-between items-center bg-card p-4 sm:p-8 rounded-2xl sm:rounded-[3rem] border-4 border-border shadow-xl relative overflow-hidden gap-4 sm:gap-0">
        <div className="absolute inset-0 bg-linear-to-r from-red-500/10 via-transparent to-yellow-500/10 pointer-events-none" />
        <button
          onClick={() => setMode(null)}
          className="text-muted-foreground hover:text-foreground font-black text-[8px] sm:text-[10px] uppercase italic tracking-widest z-10 transition-colors self-start sm:self-auto"
        >
          ← EXIT SESSION
        </button>

        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-16 z-10 w-full sm:w-auto">
          {/* My Info */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1 italic">
              {mySymbol === "R" ? "Red" : "Yellow"} (You)
            </span>
            <span className="text-xs sm:text-sm font-bold text-foreground truncate max-w-[100px] sm:max-w-[150px]">
              {username}
            </span>
            <span className="text-2xl sm:text-3xl font-black italic text-red-500 mt-1">
              {dbRoom?.state?.scores?.[userId] || 0}
            </span>
          </div>

          <div className="flex items-center gap-4 sm:gap-8">
            <div className="h-8 sm:h-12 w-px bg-border" />
            <div className="flex flex-col items-center">
              <span className="text-[8px] sm:text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">
                CURRENT TURN
              </span>
              <div
                className={`px-6 sm:px-10 py-1 sm:py-2 rounded-full font-black italic text-base sm:text-xl transition-all duration-500 ${currentPlayer === "R" ? "bg-red-600 text-white shadow-[0_0_30px_rgba(220,38,38,0.4)]" : "bg-yellow-500 text-black shadow-[0_0_30px_rgba(234,179,8,0.4)]"}`}
              >
                {currentPlayer === "R" ? "RED'S TURN" : "YELLOW'S TURN"}
              </div>
            </div>
            <div className="h-8 sm:h-12 w-px bg-border" />
          </div>

          {/* Opponent Info */}
          <div className="flex flex-col items-center text-center sm:text-right">
            <span className="text-[8px] sm:text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1 italic opacity-50">
              {mySymbol === "R" ? "Yellow" : "Red"}
            </span>
            <span className="text-xs sm:text-sm font-bold text-muted-foreground truncate max-w-[100px] sm:max-w-[150px]">
              {opponent?.username || (mode === "CPU" ? "CPU" : "Searching...")}
            </span>
            <span className="text-2xl sm:text-3xl font-black italic text-foreground/20 mt-1">
              {opponent ? dbRoom?.state?.scores?.[opponent.user_id] || 0 : "-"}
            </span>
          </div>
        </div>

        <div className="text-foreground/10 font-black italic uppercase text-[8px] sm:text-xs z-10 self-end sm:self-auto">
          Room: {dbRoom?.code || "Local"}
        </div>
      </div>

      <div className="flex-1 w-full flex items-center justify-center relative">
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
              <h2 className="text-[6rem] sm:text-[12rem] font-black italic mb-4 uppercase tracking-tighter leading-none bg-linear-to-b from-foreground to-foreground/20 bg-clip-text text-transparent drop-shadow-4xl">
                {winner === "Draw"
                  ? "GRIDLOCKED"
                  : `${winner === "R" ? "RED" : "YELLOW"} REIGNS`}
              </h2>
              <p className="text-xl sm:text-3xl font-bold text-muted-foreground uppercase tracking-[0.2em] sm:tracking-[0.5em] mb-12 italic">
                Multiverse Hierarchy Re-established
              </p>
              <div className="flex flex-col sm:flex-row gap-6 justify-center w-full max-w-2xl px-4">
                {mode === "ONLINE" ? (
                  <>
                    {dbRoom?.state?.rematch_requested_by &&
                    dbRoom.state.rematch_requested_by !== userId ? (
                      <div className="flex flex-col gap-4 bg-nexus-cyan/10 p-8 rounded-3xl border border-nexus-cyan/20 w-full animate-in fade-in zoom-in duration-500">
                        <p className="text-nexus-cyan font-black uppercase tracking-widest text-lg">
                          Opponent Requests Rematch
                        </p>
                        <div className="flex gap-4">
                          <button
                            onClick={acceptRematch}
                            className="flex-1 px-10 py-4 bg-nexus-cyan text-black font-black italic rounded-2xl hover:scale-105 active:scale-95 transition-all uppercase tracking-widest"
                          >
                            Accept
                          </button>
                          <button
                            onClick={declineRematch}
                            className="flex-1 px-10 py-4 bg-red-500/10 border border-red-500 text-red-500 font-black italic rounded-2xl hover:bg-red-500/20 transition-all uppercase tracking-widest"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ) : dbRoom?.state?.rematch_requested_by === userId ? (
                      <div className="px-12 py-8 bg-muted/20 text-muted-foreground font-black italic rounded-[2rem] animate-pulse uppercase tracking-[0.2em] text-2xl text-center border border-border/50 w-full">
                        Waiting for Opponent...
                      </div>
                    ) : (
                      <button
                        onClick={requestRematch}
                        className="px-20 py-8 bg-nexus-purple text-white font-black rounded-3xl hover:scale-110 transition-all uppercase tracking-[0.2em] text-2xl shadow-4xl shadow-purple-500/20 italic"
                      >
                        Play Again
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    onClick={() => {
                      setLocalBoard(createEmptyBoard());
                      setLocalWinner(null);
                      setLocalTurn("R");
                    }}
                    className="px-20 py-8 bg-foreground text-background font-black rounded-3xl hover:bg-foreground/80 hover:scale-110 transition-all uppercase tracking-[0.2em] text-2xl shadow-4xl italic"
                  >
                    RE-DEPLOY
                  </button>
                )}

                <button
                  onClick={() => setMode(null)}
                  className="px-20 py-8 bg-muted/10 border border-border text-foreground font-black rounded-3xl hover:bg-muted/20 hover:scale-110 transition-all uppercase tracking-[0.2em] text-2xl italic"
                >
                  RETURN TO HQ
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
