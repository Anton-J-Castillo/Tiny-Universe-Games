"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth/AuthContext";
import { RealtimeChannel } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BigBoard,
  getInitialBoard,
  isValidMove,
  checkWinner,
  Player,
  WinState,
} from "@/lib/ultimate-tic-tac-toe/logic";
import { UltimateBoard } from "./UltimateBoard";
import { getBestMove } from "@/lib/ultimate-tic-tac-toe/cpu";

type GamePhase = "HUB" | "SEARCHING" | "PLAYING" | "RESULT";

interface OnlineRoom {
  id: string;
  opponent: string;
  playerRole: Player;
}

export default function UltimateTicTacToe() {
  const router = useRouter();
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [phase, setPhase] = useState<GamePhase>("HUB");
  const [board, setBoard] = useState<BigBoard>(getInitialBoard());
  const [currentPlayer, setCurrentPlayer] = useState<Player>("X");
  const [activeSquare, setActiveSquare] = useState<number | null>(null);
  const [winner, setWinner] = useState<WinState>(null);

  const [onlinePlayers, setOnlinePlayers] = useState(0);
  const [room, setRoom] = useState<OnlineRoom | null>(null);
  const [myRole, setMyRole] = useState<Player | null>(null);
  const [isCPU, setIsCPU] = useState(false);
  const [opponentLeft, setOpponentLeft] = useState(false);
  const [rejoinData, setRejoinData] = useState<OnlineRoom | null>(null);

  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const phaseRef = useRef<GamePhase>("HUB");
  const supabaseMissing = !process.env.NEXT_PUBLIC_SUPABASE_URL;

  // Keep phaseRef synced
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // --- PERSISTENCE & RECOVERY ---
  useEffect(() => {
    if (supabaseMissing || !user || phase !== "HUB") return;

    // Clear any stale game state to prevent ghost player bug
    const savedRoom = localStorage.getItem(`uttt-room-${user.id}`);
    if (savedRoom) {
      try {
        const roomData = JSON.parse(savedRoom);
        // Only restore if it's a valid recent game (within last 5 minutes)
        const savedTime = localStorage.getItem(`uttt-room-time-${user.id}`);
        const isRecent = savedTime && Date.now() - parseInt(savedTime) < 300000;

        if (isRecent && roomData.opponent && roomData.opponent !== "Player 2") {
          setTimeout(() => setRejoinData(roomData), 0);
        } else {
          // Clear stale data
          localStorage.removeItem(`uttt-room-${user.id}`);
          localStorage.removeItem(`uttt-room-time-${user.id}`);
        }
      } catch {
        localStorage.removeItem(`uttt-room-${user.id}`);
        localStorage.removeItem(`uttt-room-time-${user.id}`);
      }
    }
  }, [supabaseMissing, user, phase]);

  const handleRejoin = () => {
    if (rejoinData) {
      setRoom(rejoinData);
      setMyRole(rejoinData.playerRole);
      setPhase("PLAYING");
      setRejoinData(null);
    }
  };

  const clearRejoin = () => {
    if (user) {
      localStorage.removeItem(`uttt-room-${user.id}`);
      localStorage.removeItem(`uttt-room-time-${user.id}`);
    }
    setRejoinData(null);
  };

  useEffect(() => {
    if (room && user) {
      localStorage.setItem(`uttt-room-${user.id}`, JSON.stringify(room));
      localStorage.setItem(`uttt-room-time-${user.id}`, Date.now().toString());
    } else if (!room && user) {
      localStorage.removeItem(`uttt-room-${user.id}`);
      localStorage.removeItem(`uttt-room-time-${user.id}`);
    }
  }, [room, user]);

  // --- GAME LOGIC ---
  const resetGame = useCallback(() => {
    setBoard(getInitialBoard());
    setCurrentPlayer("X");
    setActiveSquare(null);
    setWinner(null);
    setPhase("PLAYING");
    setOpponentLeft(false);
  }, []);

  const handleMove = useCallback(
    (bigIdx: number, smallIdx: number, isLocal = true) => {
      if (winner) return;
      if (!isValidMove(board, activeSquare, bigIdx, smallIdx)) return;

      // In online mode, verify it's my turn
      if (room && isLocal && currentPlayer !== myRole) return;
      // In CPU mode, verify it's my turn
      if (isCPU && isLocal && currentPlayer !== myRole) return;

      const newBoard = board.map((small, bIdx) => {
        if (bIdx !== bigIdx) return small;
        const newSmall = [...small];
        newSmall[smallIdx] = currentPlayer;
        return newSmall;
      });

      setBoard(newBoard);

      // determine next player first to avoid stale state in broadcast
      const nextPlayer = currentPlayer === "X" ? "O" : "X";

      // Determine next active square
      const smallBoardWinner = checkWinner(newBoard[smallIdx]);
      const nextActiveSquare = smallBoardWinner !== null ? null : smallIdx;

      setActiveSquare(nextActiveSquare);

      // Broadcast move if online and local
      if (room && isLocal && roomChannelRef.current) {
        roomChannelRef.current.send({
          type: "broadcast",
          event: "move",
          payload: { bigIdx, smallIdx, player: currentPlayer },
        });
      }

      // Check overall winner
      const bigBoardState = newBoard.map((small) => checkWinner(small));
      const gameWinner = checkWinner(bigBoardState as (Player | null)[]);

      if (gameWinner) {
        setWinner(gameWinner);
        setPhase("RESULT");
      } else {
        setCurrentPlayer(nextPlayer);
      }
    },
    [board, activeSquare, winner, room, isCPU, currentPlayer, myRole]
  );

  // --- SYNC MECHANISM ---
  const requestSync = useCallback(() => {
    if (roomChannelRef.current) {
      roomChannelRef.current.send({
        type: "broadcast",
        event: "REQUEST_SYNC",
        payload: { requester: username },
      });
    }
  }, [username]);

  // --- GAME CHANNEL & PRESENCE ---
  useEffect(() => {
    if (!room || phase !== "PLAYING" || supabaseMissing) return;

    const channel = supabase.channel(`game-${room.id}`, {
      config: { presence: { key: username } },
    });
    roomChannelRef.current = channel;

    channel
      .on("broadcast", { event: "move" }, ({ payload }) => {
        handleMove(payload.bigIdx, payload.smallIdx, false);
      })
      .on("broadcast", { event: "opponent_left" }, () => {
        setOpponentLeft(true);
      })
      .on("broadcast", { event: "REQUEST_SYNC" }, ({ payload }) => {
        if (payload.requester !== username) {
          // Send current state to the peer who just joined/refreshed
          channel.send({
            type: "broadcast",
            event: "SYNC_STATE",
            payload: {
              board,
              currentPlayer,
              activeSquare,
              winner,
              phase,
            },
          });
        }
      })
      .on("broadcast", { event: "SYNC_STATE" }, ({ payload }) => {
        // Only apply sync if we are the one who needs it (simple heuristic: empty board or specific flag)
        // For UTTT, if board is initial, we likely need sync
        setBoard(payload.board);
        setCurrentPlayer(payload.currentPlayer);
        setActiveSquare(payload.activeSquare);
        setWinner(payload.winner);
        if (payload.phase === "RESULT") setPhase("RESULT");
      })
      .on("presence", { event: "leave" }, ({ leftPresences }) => {
        if (phaseRef.current === "PLAYING") {
          const anyOpponentLeft = leftPresences.some(
            (p) => (p as unknown as { username: string }).username !== username
          );
          if (anyOpponentLeft) {
            // Wait a bit to see if they really left or just refreshed
            setTimeout(() => {
              const state = channel.presenceState();
              const isStillThere = Object.values(state).some((presences) =>
                (presences as unknown as { username: string }[]).some(
                  (p) => p.username !== username
                )
              );
              if (!isStillThere) {
                setOpponentLeft(true);
              }
            }, 5000);
          }
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            username,
            joined_at: new Date().toISOString(),
          });
          // Ask for state upon joining
          requestSync();
        }
      });

    return () => {
      channel.unsubscribe();
      roomChannelRef.current = null;
    };
  }, [
    room,
    phase,
    username,
    supabaseMissing,
    handleMove,
    board,
    currentPlayer,
    activeSquare,
    winner,
    requestSync,
  ]);

  const leaveGame = useCallback(() => {
    // Broadcast that I'm leaving
    if (roomChannelRef.current && room) {
      roomChannelRef.current.send({
        type: "broadcast",
        event: "opponent_left",
      });
    }
    setRoom(null);
    setIsCPU(false);
    setMyRole(null);
    setPhase("HUB");
    resetGame();
  }, [resetGame, room]);

  // --- GLOBAL PRESENCE (Online Count) ---
  useEffect(() => {
    if (supabaseMissing) return;
    const channel = supabase.channel("ultimate-ttt-presence", {
      config: { presence: { key: username } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        setOnlinePlayers(Object.keys(channel.presenceState()).length);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      channel.unsubscribe();
    };
  }, [supabaseMissing, username]);

  // --- MATCHMAKING (3-Way Handshake) ---
  useEffect(() => {
    if (phase !== "SEARCHING" || supabaseMissing) return;

    const channel = supabase.channel("ultimate-ttt-matchmaking");

    channel
      .on("broadcast", { event: "match_intent" }, ({ payload }) => {
        // Someone wants to match with me!
        if (payload.target === username) {
          setRoom({
            id: payload.roomId,
            opponent: payload.inviter,
            playerRole: "O",
          });
          setMyRole("O");
          setPhase("PLAYING");

          // Confirm back
          channel.send({
            type: "broadcast",
            event: "match_confirm",
            payload: {
              roomId: payload.roomId,
              confirmer: username,
              target: payload.inviter,
            },
          });
        }
      })
      .on("broadcast", { event: "match_confirm" }, ({ payload }) => {
        // My invite was accepted!
        if (payload.target === username && phaseRef.current === "SEARCHING") {
          setRoom({
            id: payload.roomId,
            opponent: payload.confirmer,
            playerRole: "X",
          });
          setMyRole("X");
          setPhase("PLAYING");
        }
      })
      .on("broadcast", { event: "search" }, ({ payload }) => {
        // Someone is searching, I'll invite them
        if (payload.u !== username && phaseRef.current === "SEARCHING") {
          const roomId = `uttt-${Math.random().toString(36).substr(2, 9)}`;

          channel.send({
            type: "broadcast",
            event: "match_intent",
            payload: { roomId, inviter: username, target: payload.u },
          });
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          // Periodically broadcast search
          const interval = setInterval(() => {
            if (phaseRef.current === "SEARCHING") {
              channel.send({
                type: "broadcast",
                event: "search",
                payload: { u: username },
              });
            }
          }, 2000);

          channel.send({
            type: "broadcast",
            event: "search",
            payload: { u: username },
          });

          return () => clearInterval(interval);
        }
      });

    return () => {
      channel.unsubscribe();
    };
  }, [phase, username, supabaseMissing]);

  const startSearching = () => {
    setPhase("SEARCHING");
    setIsCPU(false);
  };

  const startCPUMatch = () => {
    setIsCPU(true);
    setMyRole("X");
    setRoom(null);
    resetGame();
  };

  // --- CPU TURN ---
  useEffect(() => {
    if (isCPU && phase === "PLAYING" && currentPlayer === "O" && !winner) {
      const timer = setTimeout(() => {
        const move = getBestMove(board, activeSquare, "O");
        if (move.bigIdx !== -1) {
          handleMove(move.bigIdx, move.smallIdx, false);
        }
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isCPU, phase, currentPlayer, board, activeSquare, winner, handleMove]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full max-w-5xl mx-auto px-6 py-12">
      <AnimatePresence mode="wait">
        {phase === "HUB" && (
          <motion.div
            key="hub"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center space-y-12"
          >
            <div className="space-y-4">
              <h1 className="text-6xl font-black italic tracking-tighter bg-linear-to-r from-nexus-blue to-nexus-violet bg-clip-text text-transparent uppercase">
                ULTIMATE TIC-TAC-TOE
              </h1>
              <p className="text-gray-400 font-medium tracking-widest uppercase text-sm">
                Master the 9x9 Grid. Rule the Universe.
              </p>
            </div>

            {/* INSTRUCTIONS BUTTON RELOCATED */}
            <div className="fixed bottom-6 left-6 z-50">
              <button
                onClick={() =>
                  router.push("/instructions/ultimate-tic-tac-toe")
                }
                className="px-4 py-2 bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all hover:scale-105 flex items-center gap-2 text-white shadow-2xl"
              >
                <span className="text-sm">📖</span>
                <span>How to Play</span>
              </button>
            </div>

            <div className="flex flex-col md:flex-row gap-6 justify-center">
              <button
                onClick={startCPUMatch}
                className="group relative px-12 py-8 bg-white/5 border border-white/10 rounded-3xl hover:border-nexus-blue/50 hover:bg-white/10 transition-all text-left"
              >
                <div className="text-nexus-blue font-black text-2xl italic">
                  VS CPU
                </div>
                <div className="text-gray-500 text-[10px] font-bold uppercase tracking-widest mt-1">
                  Challenge the Bot
                </div>
              </button>

              <button
                onClick={startSearching}
                disabled={!user}
                className={`group relative px-12 py-8 bg-white/5 border border-white/10 rounded-3xl transition-all text-left ${
                  user
                    ? "hover:border-nexus-violet/50 hover:bg-white/10"
                    : "opacity-50 cursor-not-allowed"
                }`}
              >
                <div className="text-nexus-violet font-black text-2xl italic">
                  MULTIPLAYER
                </div>
                <div className="text-gray-500 text-[10px] font-bold uppercase tracking-widest mt-1">
                  {user
                    ? `${onlinePlayers} Players Online`
                    : "Login to Play Online"}
                </div>
              </button>
            </div>

            <Link
              href="/"
              className="inline-block text-gray-500 hover:text-white transition-colors text-xs font-black uppercase tracking-widest"
            >
              ← Return to Base
            </Link>
          </motion.div>
        )}

        {phase === "SEARCHING" && (
          <motion.div
            key="searching"
            className="flex flex-col items-center gap-8"
          >
            <div className="relative h-32 w-32">
              <div className="absolute inset-0 border-4 border-nexus-blue/20 rounded-full" />
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 border-4 border-transparent border-t-nexus-blue rounded-full"
              />
            </div>
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-black text-white italic">
                SEARCHING...
              </h2>
              <p className="text-gray-400 text-xs font-bold uppercase tracking-widest animate-pulse">
                Scanning the multiverse for a worthy foe
              </p>
            </div>
            <button
              onClick={() => setPhase("HUB")}
              className="text-red-500 text-xs font-black uppercase tracking-widest hover:text-red-400"
            >
              Abort Search
            </button>
          </motion.div>
        )}

        {(phase === "PLAYING" || phase === "RESULT") && (
          <motion.div
            key="game"
            className="w-full flex flex-col items-center gap-8"
          >
            {/* Header */}
            <div className="w-full flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/10">
              <button
                onClick={() => router.push("/")}
                className="text-gray-500 hover:text-white text-[10px] font-black uppercase tracking-widest"
              >
                ← Exit
              </button>

              <div className="flex items-center gap-8">
                <div
                  className={`flex flex-col items-center transition-opacity ${
                    currentPlayer === "X" ? "opacity-100" : "opacity-30"
                  }`}
                >
                  <span className="text-[10px] text-gray-500 font-bold uppercase">
                    Player X
                  </span>
                  <span className="text-xl font-black text-nexus-blue italic">
                    {room && myRole === "X"
                      ? "YOU"
                      : isCPU
                      ? myRole === "X"
                        ? "YOU"
                        : "BOT"
                      : "P1"}
                  </span>
                </div>
                <div className="h-8 w-px bg-white/10" />
                <div
                  className={`flex flex-col items-center transition-opacity ${
                    currentPlayer === "O" ? "opacity-100" : "opacity-30"
                  }`}
                >
                  <span className="text-[10px] text-gray-500 font-bold uppercase">
                    Player O
                  </span>
                  <span className="text-xl font-black text-nexus-violet italic">
                    {room && myRole === "O"
                      ? "YOU"
                      : isCPU
                      ? myRole === "O"
                        ? "YOU"
                        : "BOT"
                      : "P2"}
                  </span>
                </div>
              </div>

              <div className="px-4 py-1.5 bg-nexus-blue/10 border border-nexus-blue/20 rounded-full">
                <span className="text-[10px] text-nexus-blue font-black uppercase tracking-widest">
                  {room
                    ? "Ranked Match"
                    : isCPU
                    ? "Bot Skirmish"
                    : "Local Duel"}
                </span>
              </div>
            </div>

            <UltimateBoard
              board={board}
              onMove={handleMove}
              activeSquare={activeSquare}
              disabled={room || isCPU ? currentPlayer !== myRole : false}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Disconnect Modal */}
      <AnimatePresence>
        {opponentLeft && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-60 flex items-center justify-center bg-black/90 backdrop-blur-xl p-6"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-nexus-dark border border-red-500/20 p-12 rounded-[3rem] text-center shadow-2xl space-y-8 max-w-md"
            >
              <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
                <span className="text-4xl">📡</span>
              </div>
              <div className="space-y-4">
                <h2 className="text-4xl font-black italic tracking-tighter text-white uppercase">
                  Opponent Fled
                </h2>
                <div className="text-red-500 font-bold uppercase tracking-[0.2em] text-xs">
                  Their connection was lost to the void
                </div>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed">
                The multiverse remains yours. Victory by forfeit has been
                granted.
              </p>
              <button
                onClick={() => router.push("/")}
                className="w-full px-10 py-4 bg-white/5 border border-white/10 text-white font-black rounded-2xl hover:bg-white/10 active:scale-95 transition-all uppercase tracking-widest text-xs"
              >
                Return to Site Hub
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Result Modal */}
      <AnimatePresence>
        {phase === "RESULT" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-6"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-nexus-dark border border-white/10 p-12 rounded-[3rem] text-center shadow-2xl space-y-8"
            >
              <h2 className="text-7xl font-black italic tracking-tighter bg-linear-to-b from-white to-gray-400 bg-clip-text text-transparent">
                {winner === "DRAW" ? "NO ONE RULES" : `${winner} RULES`}
              </h2>
              <div className="text-gray-400 font-bold uppercase tracking-[0.3em] text-xs">
                {winner === "DRAW"
                  ? "The multiverse remains in balance"
                  : "The grid has been conquered"}
              </div>
              <button
                onClick={room ? leaveGame : resetGame}
                className="px-10 py-4 bg-nexus-blue text-white font-black rounded-2xl hover:scale-105 active:scale-95 transition-all uppercase tracking-widest text-sm shadow-[0_10px_30px_rgba(0,100,255,0.3)]"
              >
                Return to Base
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Rejoin Prompt */}
      <AnimatePresence>
        {rejoinData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-6"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-nexus-dark border border-white/10 p-8 rounded-[2rem] text-center shadow-2xl space-y-6 max-w-sm w-full"
            >
              <div className="text-4xl animate-spin-slow">🔄</div>
              <h2 className="text-2xl font-black italic tracking-tighter text-white uppercase">
                Rejoin Request
              </h2>
              <p className="text-gray-400 text-sm">
                Found active signal with{" "}
                <span className="text-nexus-blue font-bold">
                  {rejoinData.opponent}
                </span>
              </p>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <button
                  onClick={clearRejoin}
                  className="px-6 py-4 bg-white/5 hover:bg-white/10 text-gray-400 rounded-xl font-bold uppercase tracking-widest text-xs transition-colors"
                >
                  Dismiss
                </button>
                <button
                  onClick={handleRejoin}
                  className="px-6 py-4 bg-nexus-blue text-white hover:bg-nexus-blue/80 rounded-xl font-black uppercase tracking-widest text-xs transition-colors shadow-lg shadow-nexus-blue/20"
                >
                  Reconnect
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
