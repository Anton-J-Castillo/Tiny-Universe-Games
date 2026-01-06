"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth/AuthContext";
import { useRouter } from "next/navigation";
import { PoolBoard } from "./PoolBoard";
import { Ball } from "@/lib/pool/physics";
import { initBalls } from "@/lib/pool/game-logic";
import { calculateCPUMove } from "@/lib/pool/cpu";

type MatchPhase = "HUB" | "SEARCHING" | "PLAYING" | "RESULT";

interface OnlineRoom {
  id: string;
  opponent: string;
  isHost: boolean;
}

export default function PoolGame() {
  const router = useRouter();
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [phase, setPhase] = useState<MatchPhase>("HUB");
  const [balls, setBalls] = useState<Ball[]>(initBalls());
  const [onlinePlayers, setOnlinePlayers] = useState(0);
  const [room, setRoom] = useState<OnlineRoom | null>(null);
  const [isMyTurn, setIsMyTurn] = useState(true);
  const [winner, setWinner] = useState<string | null>(null);
  const [isCPU, setIsCPU] = useState(false);
  const [opponentLeft, setOpponentLeft] = useState(false);
  const cpuThinkingRef = useRef(false);

  // Groups: "none", "solid", or "stripe"
  const [myGroup, setMyGroup] = useState<"solid" | "stripe" | "none">("none");
  const [opponentGroup, setOpponentGroup] = useState<
    "solid" | "stripe" | "none"
  >("none");

  // Undo/Redo State
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const saveHistory = useCallback(() => {
    const currentState = JSON.stringify({
      balls,
      myGroup,
      opponentGroup,
      isMyTurn,
      isCPU,
      player: username,
    });

    setHistory((prev) => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(currentState);
      return newHistory;
    });
    setHistoryIndex((prev) => prev + 1);
  }, [balls, myGroup, opponentGroup, isMyTurn, isCPU, historyIndex, username]);

  const undo = () => {
    if (historyIndex > 0) {
      const prevState = JSON.parse(history[historyIndex - 1]);
      setBalls(prevState.balls);
      setMyGroup(prevState.myGroup);
      setOpponentGroup(prevState.opponentGroup);
      setIsMyTurn(prevState.isMyTurn);
      setHistoryIndex(historyIndex - 1);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const nextState = JSON.parse(history[historyIndex + 1]);
      setBalls(nextState.balls);
      setMyGroup(nextState.myGroup);
      setOpponentGroup(nextState.opponentGroup);
      setIsMyTurn(nextState.isMyTurn);
      setHistoryIndex(historyIndex + 1);
    }
  };

  const supabaseMissing = !process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- PRESENCE ---
  useEffect(() => {
    if (supabaseMissing) return;
    const channel = supabase.channel("pool-presence", {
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

  // --- MATCHMAKING ---
  useEffect(() => {
    if (phase !== "SEARCHING" || supabaseMissing) return;

    const channel = supabase.channel("pool-matchmaking");

    channel
      .on("broadcast", { event: "match" }, ({ payload }) => {
        if (payload.opponent === username) {
          setRoom({
            id: payload.roomId,
            opponent: payload.inviter,
            isHost: false,
          });
          setIsMyTurn(false);
          setPhase("PLAYING");
        }
      })
      .on("broadcast", { event: "search" }, ({ payload }) => {
        if (payload.u !== username) {
          const roomId = `pool-${Math.random().toString(36).substr(2, 9)}`;
          setRoom({ id: roomId, opponent: payload.u, isHost: true });
          setIsMyTurn(true);
          setPhase("PLAYING");

          channel.send({
            type: "broadcast",
            event: "match",
            payload: { roomId, opponent: payload.u, inviter: username },
          });
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          channel.send({
            type: "broadcast",
            event: "search",
            payload: { u: username },
          });
        }
      });

    return () => {
      channel.unsubscribe();
    };
  }, [phase, username, supabaseMissing]);

  // --- PERSISTENCE & RECOVERY ---
  useEffect(() => {
    // Wait for hydration
    if (typeof window === "undefined") return;

    // Only attempt recovery if we are in HUB phase (initial load)
    if (phase !== "HUB") return;

    if (supabaseMissing || !user) return;

    const savedGame = localStorage.getItem(`pool-room-${user.id}`);
    if (savedGame) {
      try {
        const gameData = JSON.parse(savedGame);
        // Avoid synchronous state update warning
        setTimeout(() => {
          setRoom(gameData.room);
          setBalls(gameData.balls);
          setMyGroup(gameData.myGroup);
          setOpponentGroup(gameData.opponentGroup);
          setIsMyTurn(gameData.isMyTurn);
          setPhase("PLAYING");
        }, 0);
      } catch {
        localStorage.removeItem(`pool-room-${user.id}`);
      }
    }
  }, [supabaseMissing, user, phase]);

  useEffect(() => {
    if (phase === "PLAYING" && room && user) {
      localStorage.setItem(
        `pool-room-${user.id}`,
        JSON.stringify({
          room,
          balls,
          myGroup,
          opponentGroup,
          isMyTurn,
        })
      );
    } else if (phase !== "PLAYING" && user) {
      localStorage.removeItem(`pool-room-${user.id}`);
    }
  }, [phase, room, user, balls, myGroup, opponentGroup, isMyTurn]);

  const requestSync = useCallback(() => {
    if (room && !supabaseMissing) {
      supabase.channel(`pool-game-${room.id}`).send({
        type: "broadcast",
        event: "REQUEST_SYNC",
        payload: { requester: username },
      });
    }
  }, [room, supabaseMissing, username]);

  // --- GAME CHANNEL & DISCONNECTS ---
  useEffect(() => {
    if (!room || phase !== "PLAYING" || supabaseMissing) return;

    const channel = supabase.channel(`pool-game-${room.id}`, {
      config: { presence: { key: username } },
    });

    channel
      .on("broadcast", { event: "shot" }, ({ payload }) => {
        const newBalls = [...balls];
        const cueBall = newBalls.find((b) => b.type === "cue");
        if (cueBall) {
          cueBall.velocity = payload.velocity;
          setBalls(newBalls);
        }
        // Note: Turn switching happens in handleStateUpdate after physics simulation
      })
      .on("broadcast", { event: "sync" }, ({ payload }) => {
        setBalls(payload.balls);
      })
      .on("broadcast", { event: "REQUEST_SYNC" }, ({ payload }) => {
        if (payload.requester !== username) {
          channel.send({
            type: "broadcast",
            event: "SYNC_STATE",
            payload: {
              balls,
              myGroup: opponentGroup, // Send from their perspective
              opponentGroup: myGroup,
              isMyTurn: !isMyTurn,
            },
          });
        }
      })
      .on("broadcast", { event: "SYNC_STATE" }, ({ payload }) => {
        setBalls(payload.balls);
        setMyGroup(payload.myGroup);
        setOpponentGroup(payload.opponentGroup);
        setIsMyTurn(payload.isMyTurn);
      })
      .on("presence", { event: "leave" }, ({ leftPresences }) => {
        if (phase === "PLAYING") {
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
      supabase.removeChannel(channel);
    };
  }, [
    room,
    phase,
    supabaseMissing,
    balls,
    username,
    requestSync,
    myGroup,
    opponentGroup,
    isMyTurn,
  ]);

  const handleShoot = useCallback(
    (velocity: { x: number; y: number }) => {
      const newBalls = [...balls];
      const cueBall = newBalls.find((b) => b.type === "cue");
      if (cueBall) {
        cueBall.velocity = velocity;
        setBalls(newBalls);
        setIsMyTurn(false);

        // Broadcast shot
        if (room) {
          supabase.channel(`pool-game-${room.id}`).send({
            type: "broadcast",
            event: "shot",
            payload: { velocity },
          });
        }
      }
    },
    [balls, room]
  );

  const isEightBallLegal = useCallback(
    (group: "solid" | "stripe" | "none") => {
      if (group === "none") return false;
      return (
        balls.filter((b) => b.type === group && !b.isPocketed).length === 0
      );
    },
    [balls]
  );

  // --- CPU LOGIC ---
  useEffect(() => {
    if (
      isCPU &&
      phase === "PLAYING" &&
      !isMyTurn &&
      !winner &&
      !cpuThinkingRef.current
    ) {
      const isMoving = balls.some(
        (b) => b.velocity.x !== 0 || b.velocity.y !== 0
      );
      if (!isMoving) {
        cpuThinkingRef.current = true;
        const timer = setTimeout(() => {
          const move = calculateCPUMove(
            balls,
            opponentGroup,
            isEightBallLegal(opponentGroup)
          );
          if (move) {
            handleShoot(move.velocity);
          } else {
            setIsMyTurn(true);
          }
          cpuThinkingRef.current = false;
        }, 1500);
        return () => {
          clearTimeout(timer);
          cpuThinkingRef.current = false;
        };
      }
    }
  }, [
    isCPU,
    phase,
    isMyTurn,
    winner,
    balls,
    handleShoot,
    opponentGroup,
    isEightBallLegal,
  ]);

  const handleStateUpdate = (updatedBalls: Ball[]) => {
    // 1. Detect newly pocketed balls
    const newlyPocketed = updatedBalls.filter(
      (ub) => ub.isPocketed && !balls.find((b) => b.id === ub.id)?.isPocketed
    );

    // 2. Win/Loss detection
    const eightBall = newlyPocketed.find((b) => b.number === 8);
    if (eightBall) {
      const shooterGroup = isMyTurn ? myGroup : opponentGroup;
      const wasLegal = isEightBallLegal(shooterGroup);

      setPhase("RESULT");
      if (wasLegal) {
        setWinner(
          isMyTurn ? "YOU" : isCPU ? "BOT" : room?.opponent || "Opponent"
        );
      } else {
        // Early 8-ball = instant loss
        setWinner(
          isMyTurn ? room?.opponent || (isCPU ? "BOT" : "Opponent") : "YOU"
        );
      }
      return;
    }

    // 3. Group Assignment
    if (myGroup === "none" && newlyPocketed.length > 0) {
      const groupBall = newlyPocketed.find(
        (b) => b.type === "solid" || b.type === "stripe"
      );
      if (groupBall) {
        const type = groupBall.type as "solid" | "stripe";
        if (isMyTurn) {
          setMyGroup(type);
          setOpponentGroup(type === "solid" ? "stripe" : "solid");
        } else {
          setOpponentGroup(type);
          setMyGroup(type === "solid" ? "stripe" : "solid");
        }
      }
    }

    // 4. Syncing & Turn Management
    const isMoving = updatedBalls.some(
      (b) => b.velocity.x !== 0 || b.velocity.y !== 0
    );

    if (!isMoving) {
      const previousMoving = balls.some(
        (b) => b.velocity.x !== 0 || b.velocity.y !== 0
      );

      // Sync state to others
      if (room && previousMoving) {
        supabase.channel(`pool-game-${room.id}`).send({
          type: "broadcast",
          event: "sync",
          payload: { balls: updatedBalls },
        });
      }

      // If balls JUST stopped moving, handle turn switching
      if (previousMoving) {
        // Check if current shooter pocketed one of their own balls
        const shooterGroup = isMyTurn ? myGroup : opponentGroup;
        const pottedOwn = newlyPocketed.some((b) =>
          shooterGroup === "none"
            ? b.type === "solid" || b.type === "stripe"
            : b.type === shooterGroup
        );

        if (!pottedOwn) {
          setIsMyTurn(!isMyTurn);
        }
      }
    }

    setBalls(updatedBalls);
  };

  const startCPUMatch = () => {
    setIsCPU(true);
    setRoom(null);
    setIsMyTurn(true);
    setBalls(initBalls());
    setMyGroup("none");
    setOpponentGroup("none");
    setPhase("PLAYING");
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full max-w-6xl mx-auto px-4 py-8">
      <AnimatePresence mode="wait">
        {phase === "HUB" && (
          <motion.div key="hub" className="text-center space-y-12">
            <div className="space-y-4">
              <h1 className="text-7xl font-black italic tracking-tighter bg-linear-to-r from-green-400 to-green-700 bg-clip-text text-transparent uppercase">
                8 Ball Pool
              </h1>
              <p className="text-gray-400 font-medium tracking-widest uppercase text-xs">
                Master the Angles. Command the Cloth.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-6 justify-center">
              <button
                onClick={startCPUMatch}
                className="group relative px-12 py-8 bg-white/5 border border-white/10 rounded-[2.5rem] hover:border-green-500/50 hover:bg-white/10 transition-all text-left"
              >
                <div className="text-3xl font-black italic text-green-500">
                  VS CPU
                </div>
                <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">
                  Practice your shots
                </div>
              </button>

              <button
                onClick={() => setPhase("SEARCHING")}
                disabled={!user}
                className={`group relative px-12 py-8 bg-white/5 border border-white/10 rounded-[2.5rem] transition-all text-left ${
                  user
                    ? "hover:border-green-500/50 hover:bg-white/10"
                    : "opacity-50 cursor-not-allowed"
                }`}
              >
                <div className="text-3xl font-black italic text-white flex items-center gap-4">
                  <span>ONLINE MATCH</span>
                  <span className="text-green-500">🎱</span>
                </div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-2">
                  {onlinePlayers} Hustlers Online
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

        {phase === "SEARCHING" && (
          <motion.div
            key="searching"
            className="flex flex-col items-center gap-8"
          >
            <div className="relative h-32 w-32">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 border-4 border-transparent border-t-green-500 rounded-full"
              />
              <div className="absolute inset-0 flex items-center justify-center text-4xl">
                🎱
              </div>
            </div>
            <h2 className="text-3xl font-black italic text-white animate-pulse">
              Finding a Rival...
            </h2>
            <button
              onClick={() => setPhase("HUB")}
              className="text-red-500/60 hover:text-red-500 text-[10px] font-black uppercase tracking-widest"
            >
              Cancel
            </button>
          </motion.div>
        )}

        {phase === "PLAYING" && (
          <motion.div key="playing" className="w-full space-y-8">
            <div className="relative w-full">
              <button
                onClick={() => setPhase("HUB")}
                className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white text-[10px] font-black uppercase tracking-[0.2em] transition-colors z-10"
              >
                ← Quit
              </button>

              <div className="flex justify-center items-center gap-16 bg-white/5 p-6 rounded-[3rem] border border-white/10 backdrop-blur-xl">
                <div
                  className={`flex flex-col items-center gap-3 transition-all duration-500 ${
                    isMyTurn
                      ? "scale-110 drop-shadow-[0_0_15px_rgba(34,197,94,0.3)]"
                      : "opacity-30 grayscale"
                  }`}
                >
                  <div
                    className={`w-16 h-16 rounded-full bg-linear-to-br from-green-400 to-green-600 border-4 ${
                      isMyTurn
                        ? "border-white animate-pulse"
                        : "border-transparent"
                    } flex items-center justify-center text-2xl font-black text-white shadow-2xl relative`}
                  >
                    {username[0].toUpperCase()}
                    {myGroup !== "none" && (
                      <div
                        className={`absolute -bottom-3 px-3 py-1 rounded-full shadow-lg border-2 border-white/20 flex items-center gap-1 ${
                          myGroup === "solid"
                            ? "bg-red-600"
                            : "bg-yellow-400 text-black"
                        }`}
                      >
                        <span className="text-[10px] font-black uppercase">
                          {myGroup}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="text-[10px] font-black text-white uppercase tracking-widest">
                    {username}
                  </div>
                </div>

                <div className="flex flex-col items-center gap-2">
                  <div className="text-2xl font-black italic text-white/10 tracking-tighter uppercase select-none">
                    VS
                  </div>
                </div>

                <div
                  className={`flex flex-col items-center gap-3 transition-all duration-500 ${
                    !isMyTurn
                      ? "scale-110 drop-shadow-[0_0_15px_rgba(139,92,246,0.3)]"
                      : "opacity-30 grayscale"
                  }`}
                >
                  <div
                    className={`w-16 h-16 rounded-full bg-linear-to-br from-purple-400 to-purple-600 border-4 ${
                      !isMyTurn
                        ? "border-white animate-pulse"
                        : "border-transparent"
                    } flex items-center justify-center text-2xl font-black text-white shadow-2xl relative`}
                  >
                    {!isCPU && room ? room?.opponent?.[0] || "O" : "🤖"}

                    {opponentGroup !== "none" && (
                      <div
                        className={`absolute -bottom-3 px-3 py-1 rounded-full shadow-lg border-2 border-white/20 flex items-center gap-1 ${
                          opponentGroup === "solid"
                            ? "bg-red-600 text-white"
                            : "bg-yellow-400 text-black"
                        }`}
                      >
                        <span className="text-[10px] font-black uppercase">
                          {opponentGroup}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="text-[10px] font-black text-white uppercase tracking-widest">
                    {isCPU ? "CPU Bot" : room?.opponent || "Opponent"}
                  </div>
                </div>
              </div>
            </div>

            {/* Instructions Link */}
            <div className="absolute top-4 right-4 z-20">
              <button
                onClick={() => router.push("/instructions/pool")}
                className="flex items-center gap-2 px-4 py-2 bg-white/5 rounded-full hover:bg-white/10 transition text-xs font-bold uppercase tracking-widest text-gray-400 hover:text-white"
              >
                <span>?</span>
                <span>How to Play</span>
              </button>
            </div>

            <div className="w-full relative aspect-2/1 bg-[#1a1a1a] rounded-2xl shadow-2xl border-8 border-[#3a2010] overflow-hidden">
              <PoolBoard
                balls={balls}
                onShoot={(v) => {
                  if (isCPU || !room) saveHistory();
                  handleShoot(v);
                }}
                isMyTurn={isMyTurn}
                onStateUpdate={handleStateUpdate}
                myGroup={myGroup}
              />
            </div>

            {/* Undo/Redo Controls */}
            {(isCPU || !room) && (
              <div className="flex justify-center gap-4">
                <button
                  onClick={undo}
                  disabled={historyIndex <= 0}
                  className={`p-4 rounded-full bg-white/10 border border-white/10 transition-all ${
                    historyIndex > 0
                      ? "hover:bg-white/20 hover:scale-110"
                      : "opacity-30 cursor-not-allowed"
                  }`}
                >
                  Undo
                </button>
                <button
                  onClick={redo}
                  disabled={historyIndex >= history.length - 1}
                  className={`p-4 rounded-full bg-white/10 border border-white/10 transition-all ${
                    historyIndex < history.length - 1
                      ? "hover:bg-white/20 hover:scale-110"
                      : "opacity-30 cursor-not-allowed"
                  }`}
                >
                  Redo
                </button>
              </div>
            )}
          </motion.div>
        )}

        {phase === "RESULT" && (
          <motion.div
            key="result"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-8 bg-white/5 p-12 rounded-[3rem] border border-white/10 backdrop-blur-xl"
          >
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-gray-400 uppercase tracking-widest">
                Match Result
              </h2>
              <div className="text-6xl font-black italic tracking-tighter text-white uppercase">
                {winner === "YOU" ? "Victory!" : "Defeat"}
              </div>
            </div>

            <div className="text-xl font-bold text-green-500">
              {winner === "YOU"
                ? "You cleared the table!"
                : `${winner} wins the rack.`}
            </div>

            <div className="flex flex-col gap-4">
              <button
                onClick={() => {
                  setBalls(initBalls());
                  setPhase("HUB");
                }}
                className="px-12 py-4 bg-white text-black font-black uppercase tracking-widest rounded-full hover:bg-green-500 hover:text-white transition-all transform hover:scale-105"
              >
                Play Again
              </button>
              <button
                onClick={() => router.push("/")}
                className="text-gray-500 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors"
              >
                Back to Hub
              </button>
            </div>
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
                onClick={() => setPhase("HUB")}
                className="w-full px-10 py-4 bg-white/5 border border-white/10 text-white font-black rounded-2xl hover:bg-white/10 active:scale-95 transition-all uppercase tracking-widest text-xs"
              >
                Return to Hub
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
