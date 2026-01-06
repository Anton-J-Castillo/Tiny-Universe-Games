"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth/AuthContext";
import { RealtimeChannel } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { Chess, Color, Square } from "chess.js";
import { createGame, getGameState, GameState } from "@/lib/chess/logic";
import { ChessBoard } from "./ChessBoard";
import { getBestMove } from "@/lib/chess/cpu";

type MatchPhase = "HUB" | "DIFFICULTY" | "SEARCHING" | "PLAYING" | "RESULT";

interface OnlineRoom {
  id: string;
  opponent: string;
  myColor: Color;
}

export default function ChessGame() {
  const router = useRouter();
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [phase, setPhase] = useState<MatchPhase>("HUB");
  const [chess, setChess] = useState<Chess>(createGame());
  const [gameState, setGameState] = useState<GameState>(getGameState(chess));

  const [room, setRoom] = useState<OnlineRoom | null>(null);
  const [onlinePlayers, setOnlinePlayers] = useState(0);
  const [opponentLeft, setOpponentLeft] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(
    null
  );
  const [vsCPU, setVsCPU] = useState(false);
  const [difficulty, setDifficulty] = useState(2); // 1-4
  const [isCPUMoving, setIsCPUMoving] = useState(false);

  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const phaseRef = useRef<MatchPhase>("HUB");
  const supabaseMissing = !process.env.NEXT_PUBLIC_SUPABASE_URL;

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // --- PRESENCE ---
  useEffect(() => {
    if (supabaseMissing) return;
    const channel = supabase.channel("chess-presence", {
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

  // --- PERSISTENCE & RECOVERY ---
  useEffect(() => {
    if (supabaseMissing || !user || phase !== "HUB") return;

    const savedRoom = localStorage.getItem(`chess-room-${user.id}`);
    if (savedRoom) {
      try {
        const roomData = JSON.parse(savedRoom);
        // Avoid synchronous state update warning
        setTimeout(() => {
          setRoom(roomData);
          setPhase("PLAYING");
        }, 0);
      } catch {
        localStorage.removeItem(`chess-room-${user.id}`);
      }
    }
  }, [supabaseMissing, user, phase]);

  useEffect(() => {
    if (room && user) {
      localStorage.setItem(`chess-room-${user.id}`, JSON.stringify(room));
    } else if (!room && user) {
      localStorage.removeItem(`chess-room-${user.id}`);
    }
  }, [room, user]);

  const handleMove = useCallback(
    (from: string, to: string) => {
      if (gameState.isGameOver || opponentLeft) return;
      if (room && gameState.turn !== room.myColor) return;

      try {
        const move = chess.move({ from, to, promotion: "q" }); // Default promotion to queen
        if (move) {
          const newFen = chess.fen();
          setChess(new Chess(newFen));
          setGameState(getGameState(chess));
          setLastMove({ from, to });

          if (room && roomChannelRef.current) {
            roomChannelRef.current.send({
              type: "broadcast",
              event: "move",
              payload: { from, to, fen: newFen },
            });
          }

          if (chess.isGameOver()) {
            setPhase("RESULT");
          }
        }
      } catch {
        // Invalid move
      }
    },
    [chess, gameState, opponentLeft, room]
  );

  const handleRemoteMove = useCallback(
    (from: string, to: string, fen?: string) => {
      try {
        if (fen) {
          chess.load(fen);
        } else {
          chess.move({ from, to, promotion: "q" });
        }
        setChess(new Chess(chess.fen()));
        setGameState(getGameState(chess));
        setLastMove({ from, to });

        if (chess.isGameOver()) {
          setPhase("RESULT");
        }
      } catch (e) {
        console.error("Remote move error:", e);
      }
    },
    [chess]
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

  // --- MATCH CHANNEL ---
  useEffect(() => {
    if (!room || phase !== "PLAYING" || supabaseMissing) return;

    const channel = supabase.channel(`chess-game-${room.id}`, {
      config: { presence: { key: username } },
    });
    roomChannelRef.current = channel;

    channel
      .on("broadcast", { event: "move" }, ({ payload }) => {
        handleRemoteMove(payload.from, payload.to, payload.fen);
      })
      .on("broadcast", { event: "REQUEST_SYNC" }, ({ payload }) => {
        if (payload.requester !== username) {
          channel.send({
            type: "broadcast",
            event: "SYNC_STATE",
            payload: {
              fen: chess.fen(),
              lastMove,
              phase,
            },
          });
        }
      })
      .on("broadcast", { event: "SYNC_STATE" }, ({ payload }) => {
        chess.load(payload.fen);
        setChess(new Chess(chess.fen()));
        setGameState(getGameState(chess));
        setLastMove(payload.lastMove);
        if (payload.phase === "RESULT") setPhase("RESULT");
      })
      .on("presence", { event: "leave" }, ({ leftPresences }) => {
        if (phaseRef.current === "PLAYING") {
          const anyOpponentLeft = leftPresences.some(
            (p) => (p as unknown as { username: string }).username !== username
          );
          if (anyOpponentLeft) {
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
    handleRemoteMove,
    chess,
    lastMove,
    requestSync,
  ]);

  // --- MATCHMAKING (3-Way Handshake) ---
  useEffect(() => {
    if (phase !== "SEARCHING" || supabaseMissing) return;

    const channel = supabase.channel("chess-matchmaking");

    channel
      .on("broadcast", { event: "match_intent" }, ({ payload }) => {
        if (payload.target === username) {
          setRoom({
            id: payload.roomId,
            opponent: payload.inviter,
            myColor: "b",
          });
          setPhase("PLAYING");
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
        if (payload.target === username && phaseRef.current === "SEARCHING") {
          setRoom({
            id: payload.roomId,
            opponent: payload.confirmer,
            myColor: "w",
          });
          setPhase("PLAYING");
        }
      })
      .on("broadcast", { event: "search" }, ({ payload }) => {
        if (payload.u !== username && phaseRef.current === "SEARCHING") {
          const roomId = `chess-${Math.random().toString(36).substr(2, 9)}`;
          channel.send({
            type: "broadcast",
            event: "match_intent",
            payload: { roomId, inviter: username, target: payload.u },
          });
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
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

  const resetMatch = () => {
    const newChess = createGame();
    setChess(newChess);
    setGameState(getGameState(newChess));
    setLastMove(null);
    setOpponentLeft(false);
    setVsCPU(false);
    setIsCPUMoving(false);
  };

  const startSearching = () => {
    resetMatch();
    setPhase("SEARCHING");
  };

  const startCPUMatch = (diff: number) => {
    resetMatch();
    setDifficulty(diff);
    setVsCPU(true);
    setPhase("PLAYING");
  };

  // CPU Move Trigger
  useEffect(() => {
    if (
      vsCPU &&
      phase === "PLAYING" &&
      gameState.turn === "b" &&
      !gameState.isGameOver
    ) {
      const timer = setTimeout(() => {
        setIsCPUMoving(true);
        // Slightly longer delay for the "thinking" feel
        const thinkingTimer = setTimeout(() => {
          const move = getBestMove(chess, difficulty);
          if (move) {
            handleRemoteMove(move.from, move.to);
          }
          setIsCPUMoving(false);
        }, 800);
        return () => clearTimeout(thinkingTimer);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [
    vsCPU,
    phase,
    gameState.turn,
    gameState.isGameOver,
    chess,
    difficulty,
    handleRemoteMove,
  ]);

  const getCheckSquare = (): Square | null => {
    if (!gameState.isCheck) return null;
    const pieces = chess.board().flat();
    const king = pieces.find(
      (p) => p && p.type === "k" && p.color === gameState.turn
    );
    return king ? king.square : null;
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full max-w-5xl mx-auto px-4 py-8">
      <AnimatePresence mode="wait">
        {phase === "HUB" && (
          <motion.div key="hub" className="text-center space-y-12">
            <div className="space-y-4">
              <h1 className="text-7xl font-black italic tracking-tighter bg-linear-to-r from-white to-gray-500 bg-clip-text text-transparent uppercase">
                Chess
              </h1>
              <p className="text-gray-400 font-medium tracking-widest uppercase text-xs">
                The Battle of Kings. A Game for Sages.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl px-4">
              <button
                onClick={startSearching}
                disabled={!user}
                className={`group relative p-8 bg-white/5 border border-white/10 rounded-[2.5rem] hover:border-nexus-blue/50 hover:bg-white/10 transition-all ${
                  !user && "opacity-50 pointer-events-none"
                }`}
              >
                <div className="text-2xl font-black italic text-white flex flex-col items-center gap-2">
                  <span className="text-4xl">🌐</span>
                  <span>ONLINE BATTLE</span>
                </div>
                <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">
                  {user
                    ? `${onlinePlayers} Sages Online`
                    : "Connect to Play Online"}
                </div>
              </button>

              <button
                onClick={() => setPhase("DIFFICULTY")}
                className="group relative p-8 bg-white/5 border border-white/10 rounded-[2.5rem] hover:border-nexus-violet/50 hover:bg-white/10 transition-all"
              >
                <div className="text-2xl font-black italic text-white flex flex-col items-center gap-2">
                  <span className="text-4xl">🤖</span>
                  <span>VS CPU</span>
                </div>
                <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">
                  CHALLENGE THE ENGINE
                </div>
              </button>
            </div>

            <button
              onClick={() => router.push("/")}
              className="block mx-auto text-gray-500 hover:text-white transition-colors text-[10px] font-black uppercase tracking-widest"
            >
              ← Return Home
            </button>
          </motion.div>
        )}

        {phase === "DIFFICULTY" && (
          <motion.div
            key="difficulty"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center space-y-12 w-full max-w-xl"
          >
            <div className="space-y-4">
              <h2 className="text-4xl font-black italic text-white tracking-tight uppercase">
                Choose Difficulty
              </h2>
              <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">
                Prepare your strategy, Sage.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                {
                  label: "Novice",
                  level: 1,
                  color: "from-blue-500/20 to-blue-600/20",
                  borderColor: "hover:border-blue-500/50",
                },
                {
                  label: "Casual",
                  level: 2,
                  color: "from-green-500/20 to-green-600/20",
                  borderColor: "hover:border-green-500/50",
                },
                {
                  label: "Expert",
                  level: 3,
                  color: "from-orange-500/20 to-orange-600/20",
                  borderColor: "hover:border-orange-500/50",
                },
                {
                  label: "Master",
                  level: 4,
                  color: "from-red-500/20 to-red-600/20",
                  borderColor: "hover:border-red-500/50",
                },
              ].map((diff) => (
                <button
                  key={diff.level}
                  onClick={() => startCPUMatch(diff.level)}
                  className={`p-6 rounded-3xl bg-linear-to-br ${diff.color} border border-white/5 ${diff.borderColor} transition-all group`}
                >
                  <div className="text-lg font-black italic text-white group-hover:scale-110 transition-transform">
                    {diff.label}
                  </div>
                  <div className="text-[8px] font-bold text-white/40 uppercase tracking-widest mt-1">
                    Level {diff.level}
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={() => setPhase("HUB")}
              className="text-gray-500 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors"
            >
              ← Back to Hub
            </button>
          </motion.div>
        )}

        {phase === "SEARCHING" && (
          <motion.div
            key="searching"
            className="flex flex-col items-center gap-12 text-center"
          >
            <div className="relative h-40 w-40">
              <div className="absolute inset-0 border-8 border-nexus-blue/10 rounded-full" />
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 border-8 border-transparent border-t-nexus-blue rounded-full shadow-[0_0_30px_rgba(0,100,255,0.3)]"
              />
              <div className="absolute inset-0 flex items-center justify-center text-4xl">
                👑
              </div>
            </div>
            <div className="space-y-3">
              <h2 className="text-4xl font-black italic text-white tracking-tight">
                SUMMONING RIVAL...
              </h2>
              <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest animate-pulse">
                Traversing the infinite kingdoms
              </p>
            </div>
            <button
              onClick={() => setPhase("HUB")}
              className="text-red-500/60 hover:text-red-500 text-[10px] font-black uppercase tracking-widest transition-colors"
            >
              Cancel Summoning
            </button>
          </motion.div>
        )}

        {(phase === "PLAYING" || phase === "RESULT") && (
          <motion.div key="playing" className="w-full max-w-2xl space-y-8">
            <div className="flex justify-between items-center bg-white/5 p-4 rounded-3xl border border-white/10 backdrop-blur-md">
              <button
                onClick={() => router.push("/")}
                className="text-gray-500 hover:text-white text-[10px] font-black uppercase tracking-[0.2em] transition-colors"
              >
                ← Surrender
              </button>

              <div className="flex items-center gap-8">
                <div
                  className={`text-center space-y-1 transition-opacity duration-500 ${
                    gameState.turn === "w"
                      ? "opacity-100 scale-110"
                      : "opacity-30"
                  }`}
                >
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                    White
                  </div>
                  <div className="text-xl font-black italic text-white flex items-center gap-2">
                    {vsCPU ? "YOU" : room?.myColor === "w" ? "YOU" : "GUEST"}
                    {gameState.turn === "w" && (
                      <span className="w-2 h-2 rounded-full bg-nexus-blue shadow-[0_0_10px_rgba(0,100,255,0.8)]" />
                    )}
                  </div>
                </div>

                <div className="h-10 w-px bg-white/10" />

                <div
                  className={`text-center space-y-1 transition-opacity duration-500 ${
                    gameState.turn === "b"
                      ? "opacity-100 scale-110"
                      : "opacity-30"
                  }`}
                >
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                    Black
                  </div>
                  <div className="text-xl font-black italic text-white flex items-center gap-2">
                    {vsCPU ? "CPU" : room?.myColor === "b" ? "YOU" : "GUEST"}
                    {gameState.turn === "b" && (
                      <span className="w-2 h-2 rounded-full bg-nexus-violet shadow-[0_0_10px_rgba(168,85,247,0.8)]" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <div className="text-[10px] font-black text-nexus-blue uppercase tracking-widest bg-nexus-blue/10 px-3 py-1 rounded-full border border-nexus-blue/20">
                  {isCPUMoving
                    ? "CPU IS THINKING..."
                    : vsCPU
                    ? `VS CPU - LVL ${difficulty}`
                    : "BATTLE ONGOING"}
                </div>
              </div>
            </div>

            <ChessBoard
              chess={chess}
              board={chess.board()}
              onMove={handleMove}
              turn={gameState.turn}
              myColor={room?.myColor}
              lastMove={lastMove}
              checkSquare={getCheckSquare()}
            />

            {opponentLeft && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center p-4 bg-red-500/10 border border-red-500/20 rounded-2xl"
              >
                <div className="text-red-500 text-xs font-black uppercase tracking-widest animate-pulse">
                  Opponent connection severed! Victory by default.
                </div>
                <button
                  onClick={() => router.push("/")}
                  className="mt-2 text-white/40 hover:text-white text-[8px] font-black uppercase tracking-widest transition-colors"
                >
                  Return to Hub
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* RESULT MODAL */}
      <AnimatePresence>
        {phase === "RESULT" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-2xl p-6"
          >
            <motion.div
              initial={{ scale: 0.9, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-black border border-white/10 p-16 rounded-[4rem] text-center shadow-2xl space-y-10 max-w-xl w-full"
            >
              <div className="space-y-4">
                <div className="text-[12px] font-bold text-nexus-blue uppercase tracking-[0.5em] animate-pulse">
                  GAME OVER
                </div>
                <h2 className="text-8xl font-black italic tracking-tighter text-white uppercase wrap-break-word">
                  {gameState.isCheckmate
                    ? (gameState.turn === "w" ? "BLACK" : "WHITE") + " WINS"
                    : "STALEMATE"}
                </h2>
                <div className="text-gray-500 font-bold uppercase tracking-[0.3em] text-[10px]">
                  {gameState.isCheckmate
                    ? "The King has fallen."
                    : "The match ends in an eternal draw."}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 pt-4">
                <button
                  onClick={() => router.push("/")}
                  className="px-12 py-5 bg-white text-black font-black rounded-3xl hover:scale-105 active:scale-95 transition-all uppercase tracking-widest text-[12px] shadow-[0_15px_40px_rgba(255,255,255,0.2)]"
                >
                  Return to Throne Room
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
