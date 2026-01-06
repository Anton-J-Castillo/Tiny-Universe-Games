"use client";

import { useState, useCallback, useEffect, useRef } from "react";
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
import { supabase } from "@/lib/supabase";

type GameMode = "CPU" | "ONLINE" | null;

export default function TicTacToeGame() {
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [isHub, setIsHub] = useState(true);
  const [mode, setMode] = useState<GameMode>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [board, setBoard] = useState<Board>(Array(9).fill(null));
  const [isXNext, setIsXNext] = useState(true);
  const [winner, setWinner] = useState<Player | "Draw" | null>(null);
  const [winningLine, setWinningLine] = useState<number[] | null>(null);
  const [onlinePlayers, setOnlinePlayers] = useState(0);

  // Online Match State
  const [gameId, setGameId] = useState<string | null>(null);
  const [mySymbol, setMySymbol] = useState<Player | null>(null);
  const [opponentName, setOpponentName] = useState<string>("");
  const [isSearching, setIsSearching] = useState(false);
  const [amIReady, setAmIReady] = useState(false);
  const [isOpponentReady, setIsOpponentReady] = useState(false);
  const [seriesScore, setSeriesScore] = useState({ me: 0, opponent: 0 });
  const [scoreCounted, setScoreCounted] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [opponentLeft, setOpponentLeft] = useState(false);
  const [supabaseMissing] = useState(() => {
    return (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
  });

  // --- Functions (Declared early to avoid hoisting issues) ---

  const applyMove = useCallback(
    (index: number, player: Player) => {
      setBoard((prev) => {
        const next = [...prev];
        next[index] = player;

        // Calculate winner immediately to avoid cascading renders in useEffect
        const result = checkWinner(next);
        if (result) {
          setWinner(result);
        }
        if (result !== "Draw") {
          const WINNING_COMBINATIONS = [
            [0, 1, 2],
            [3, 4, 5],
            [6, 7, 8],
            [0, 3, 6],
            [1, 4, 7],
            [2, 5, 8],
            [0, 4, 8],
            [2, 4, 6],
          ];
          const line = WINNING_COMBINATIONS.find(
            ([a, b, c]) => next[a] && next[a] === next[b] && next[a] === next[c]
          );
          if (line) setWinningLine(line);
        }

        return next;
      });
      setIsXNext(!isXNext);
    },
    [isXNext]
  );

  const resetGameLocally = useCallback(() => {
    setBoard(Array(9).fill(null));
    setIsXNext(true);
    setWinner(null);
    setWinningLine(null);
    setAmIReady(false);
    setIsOpponentReady(false);
    setScoreCounted(false);
    setOpponentLeft(false);
  }, []);

  const resetGame = useCallback(() => {
    if (mode !== "ONLINE") {
      resetGameLocally();
      return;
    }

    if (gameId && mode === "ONLINE" && !supabaseMissing) {
      setAmIReady(true);
      supabase.channel(gameId).send({
        type: "broadcast",
        event: "rematch_ready",
        payload: { username },
      });
    }
  }, [gameId, mode, resetGameLocally, supabaseMissing, username]);

  const handleSquareClick = useCallback(
    (index: number) => {
      if (board[index] || winner || isSearching) return;

      // Turn control logic
      const currentPlayer = isXNext ? "X" : "O";

      if (mode === "CPU") {
        if (!isXNext) return; // User is always X in CPU mode
      } else if (mode === "ONLINE") {
        if (currentPlayer !== mySymbol) return;

        // Broadcast move
        if (gameId && !supabaseMissing) {
          supabase.channel(gameId).send({
            type: "broadcast",
            event: "move",
            payload: { index, player: mySymbol },
          });
        }
      }

      applyMove(index, currentPlayer);
    },
    [
      board,
      winner,
      isSearching,
      isXNext,
      mode,
      mySymbol,
      gameId,
      supabaseMissing,
      applyMove,
    ]
  );

  // --- Effects ---

  // --- PERSISTENCE & RECOVERY ---
  useEffect(() => {
    if (supabaseMissing || !user || !isHub) return;

    const savedGame = localStorage.getItem(`ttt-room-${user.id}`);
    if (savedGame) {
      try {
        const gameData = JSON.parse(savedGame);
        // Avoid synchronous state update warning
        setTimeout(() => {
          setGameId(gameData.gameId);
          setMySymbol(gameData.mySymbol);
          setOpponentName(gameData.opponentName);
          setMode("ONLINE");
          setIsHub(false);
          setIsSearching(false);
        }, 0);
      } catch {
        localStorage.removeItem(`ttt-room-${user.id}`);
      }
    }
  }, [supabaseMissing, user, isHub]);

  useEffect(() => {
    if (gameId && user && mode === "ONLINE") {
      localStorage.setItem(
        `ttt-room-${user.id}`,
        JSON.stringify({
          gameId,
          mySymbol,
          opponentName,
        })
      );
    } else if ((!gameId || mode !== "ONLINE") && user) {
      localStorage.removeItem(`ttt-room-${user.id}`);
    }
  }, [gameId, user, mode, mySymbol, opponentName]);

  const requestSync = useCallback(() => {
    if (gameId && !supabaseMissing) {
      supabase.channel(gameId).send({
        type: "broadcast",
        event: "REQUEST_SYNC",
        payload: { requester: username },
      });
    }
  }, [gameId, supabaseMissing, username]);

  // Player Counter & Presence
  useEffect(() => {
    if (supabaseMissing) return;

    const channel = supabase.channel("tictactoe-presence", {
      config: { presence: { key: username || "anonymous" } },
    });
    channel
      .on("presence", { event: "sync" }, () =>
        setOnlinePlayers(Object.keys(channel.presenceState()).length)
      )
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            online_at: new Date().toISOString(),
            isSearching: isSearching,
          });
          requestSync();
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabaseMissing, username, isSearching, gameId, requestSync]);

  // Matchmaking logic
  useEffect(() => {
    if (mode !== "ONLINE" || isHub || supabaseMissing || !!gameId) return;

    const matchmakingChannel = supabase.channel("matchmaking");

    matchmakingChannel
      .on("broadcast", { event: "match_intent" }, ({ payload }) => {
        if (payload.target === username) {
          const id = payload.channelId;
          setGameId(id);
          setMySymbol("O");
          setOpponentName(payload.inviter);
          setIsSearching(false);
          setIsHub(false);

          matchmakingChannel.send({
            type: "broadcast",
            event: "match_confirm",
            payload: {
              channelId: id,
              confirmer: username,
              target: payload.inviter,
            },
          });
        }
      })
      .on("broadcast", { event: "match_confirm" }, ({ payload }) => {
        if (payload.target === username && isSearching) {
          setGameId(payload.channelId);
          setMySymbol("X");
          setOpponentName(payload.confirmer);
          setIsSearching(false);
          setIsHub(false);
        }
      })
      .on("broadcast", { event: "search" }, ({ payload }) => {
        // Only respond if I am also searching
        if (payload.username !== username && isSearching) {
          const id = `game-${Math.random().toString(36).substr(2, 9)}`;

          matchmakingChannel.send({
            type: "broadcast",
            event: "match_intent",
            payload: {
              channelId: id,
              target: payload.username,
              inviter: username,
            },
          });
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && isSearching) {
          const interval = setInterval(() => {
            if (isSearching) {
              matchmakingChannel.send({
                type: "broadcast",
                event: "search",
                payload: { username },
              });
            }
          }, 2000);

          matchmakingChannel.send({
            type: "broadcast",
            event: "search",
            payload: { username },
          });

          return () => clearInterval(interval);
        }
      });

    return () => {
      supabase.removeChannel(matchmakingChannel);
    };
  }, [mode, isHub, supabaseMissing, gameId, username, isSearching]);

  // Moves listener
  useEffect(() => {
    if (!gameId || supabaseMissing) return;

    const gameChannel = supabase
      .channel(gameId)
      .on("broadcast", { event: "move" }, ({ payload }) => {
        if (payload.player !== mySymbol) {
          applyMove(payload.index, payload.player);
        }
      })
      .on("broadcast", { event: "reset" }, () => {
        resetGameLocally();
      })
      .on("broadcast", { event: "rematch_ready" }, ({ payload }) => {
        if (payload.username !== username) {
          setIsOpponentReady(true);
        }
      })
      .on("broadcast", { event: "player_left" }, () => {
        setOpponentLeft(true);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(gameChannel);
    };
  }, [
    gameId,
    supabaseMissing,
    mySymbol,
    username,
    applyMove,
    resetGameLocally,
  ]);

  // Handle cross-page disconnects
  const disconnectRef = useRef({ gameId, mode, username, isHub });
  useEffect(() => {
    disconnectRef.current = { gameId, mode, username, isHub };
  }, [gameId, mode, username, isHub]);

  useEffect(() => {
    const handleDisconnect = () => {
      const {
        gameId: id,
        mode: m,
        username: u,
        isHub: ih,
      } = disconnectRef.current;
      if (id && m === "ONLINE" && !supabaseMissing && !ih) {
        supabase.channel(id).send({
          type: "broadcast",
          event: "player_left",
          payload: { username: u },
        });
      }
    };

    window.addEventListener("beforeunload", handleDisconnect);
    return () => {
      window.removeEventListener("beforeunload", handleDisconnect);
      handleDisconnect();
    };
  }, [supabaseMissing]);

  // Score Tracking for TicTacToe
  useEffect(() => {
    if (mode === "ONLINE" && winner && !scoreCounted) {
      const timer = setTimeout(() => {
        setScoreCounted(true);
        const isMeWinner = winner === mySymbol;
        if (isMeWinner) {
          setSeriesScore((prev) => ({ ...prev, me: prev.me + 1 }));
        } else if (winner !== "Draw") {
          setSeriesScore((prev) => ({
            ...prev,
            opponent: prev.opponent + 1,
          }));
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [winner, mode, mySymbol, scoreCounted]);

  const confirmLeave = () => {
    if (gameId && mode === "ONLINE" && !supabaseMissing) {
      supabase.channel(gameId).send({
        type: "broadcast",
        event: "player_left",
        payload: { username },
      });
    }
    setIsHub(true);
    setMode(null);
    setGameId(null);
    setIsSearching(false);
    resetGameLocally();
    setSeriesScore({ me: 0, opponent: 0 });
    setShowLeaveConfirm(false);
  };

  // Handle mutual rematch
  useEffect(() => {
    if (amIReady && isOpponentReady) {
      const timer = setTimeout(() => {
        resetGameLocally();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [amIReady, isOpponentReady, resetGameLocally]);

  // CPU Move logic
  useEffect(() => {
    if (mode === "CPU" && !isXNext && !winner && !isHub) {
      const timer = setTimeout(() => {
        const bestMove = getCPUMove(board, "O", difficulty);
        if (bestMove !== -1) {
          // Note: We call applyMove directly to avoid handleSquareClick's turn enforcement
          applyMove(bestMove, "O");
        }
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [board, isXNext, winner, mode, isHub, applyMove, difficulty]);

  const handleStartGame = (selectedMode: GameMode) => {
    if (!username.trim()) return;
    localStorage.setItem("tictactoe_username", username);
    setMode(selectedMode);
    setIsHub(false);
    if (selectedMode === "ONLINE") {
      setIsSearching(true);
    }
    resetGameLocally();
  };

  if (isHub) {
    return (
      <div className="flex flex-col items-center gap-8 w-full max-w-md mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="text-center">
          <h1 className="text-4xl font-black bg-linear-to-r from-nexus-cyan to-nexus-violet bg-clip-text text-transparent mb-2">
            Tic-Tac-Toe
          </h1>
          <p className="text-gray-400">Enter your name to start playing</p>
        </div>

        <div className="w-full space-y-6 bg-nexus-dark/50 p-8 rounded-3xl border border-white/5 shadow-2xl">
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10">
            <div className="h-10 w-10 rounded-full bg-nexus-cyan/20 flex items-center justify-center text-nexus-cyan font-bold">
              {username[0]?.toUpperCase()}
            </div>
            <div>
              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                Playing as
              </p>
              <p className="text-lg font-bold text-white leading-none">
                {username}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2 ml-1">
              CPU Difficulty
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["Easy", "Medium", "Hard"] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`py-2 px-3 rounded-xl border text-sm font-bold transition-all ${
                    difficulty === d
                      ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan shadow-[0_0_10px_rgba(6,182,212,0.3)]"
                      : "bg-white/5 border-white/10 text-gray-500 hover:text-gray-300 hover:bg-white/10"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <button
              onClick={() => handleStartGame("CPU")}
              className="group relative flex flex-col items-center gap-3 p-6 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/10 transition-all"
            >
              <div className="h-12 w-12 rounded-full bg-nexus-violet/20 flex items-center justify-center text-nexus-violet group-hover:scale-110 transition-transform">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <span className="font-bold text-sm">VS CPU</span>
            </button>

            <button
              onClick={() => handleStartGame("ONLINE")}
              disabled={!user}
              className={`group relative flex flex-col items-center gap-3 p-6 rounded-2xl border transition-all ${
                user
                  ? "bg-white/5 border-white/10 hover:bg-white/10"
                  : "bg-black/40 border-dashed border-white/5 opacity-50 cursor-not-allowed"
              }`}
            >
              <div
                className={`h-12 w-12 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform ${
                  user
                    ? "bg-nexus-cyan/20 text-nexus-cyan"
                    : "bg-gray-500/10 text-gray-500"
                }`}
              >
                {user ? (
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                  </svg>
                ) : (
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                )}
              </div>
              <span className="font-bold text-sm">Online Match</span>
              {!user && (
                <span className="absolute -bottom-10 left-0 right-0 text-[10px] text-nexus-cyan font-bold tracking-tight text-center">
                  LOGIN TO PLAY ONLINE
                </span>
              )}
              {user && (
                <div className="absolute top-2 right-2 flex items-center gap-1">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </span>
                  <span className="text-[10px] text-green-500 font-bold">
                    {onlinePlayers}
                  </span>
                </div>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 items-center max-w-4xl mx-auto w-full">
      <div className="w-full flex justify-between items-center">
        <button
          onClick={() => {
            if (mode === "ONLINE") setShowLeaveConfirm(true);
            else {
              setIsHub(true);
              setMode(null);
              resetGameLocally();
            }
          }}
          className="flex items-center text-gray-500 hover:text-white transition-colors text-sm font-bold"
        >
          <svg
            className="w-5 h-5 mr-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          Back to Lobby
        </button>

        {mode === "ONLINE" && (
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-4 bg-white/5 px-6 py-2 rounded-2xl border border-white/10 shadow-xl backdrop-blur-md">
              <div className="flex flex-col items-center">
                <span className="text-[10px] text-gray-500 font-black uppercase tracking-widest">
                  YOU
                </span>
                <span className="text-xl font-black text-nexus-cyan italic">
                  {seriesScore.me}
                </span>
              </div>
              <div className="h-8 w-px bg-white/10" />
              <div className="text-xs font-black text-white/20 italic tracking-tighter uppercase">
                SERIES
              </div>
              <div className="h-8 w-px bg-white/10" />
              <div className="flex flex-col items-center">
                <span className="text-[10px] text-gray-500 font-black uppercase tracking-widest">
                  {opponentName || "OPP"}
                </span>
                <span className="text-xl font-black text-nexus-violet italic">
                  {seriesScore.opponent}
                </span>
              </div>
            </div>
            {opponentLeft && (
              <span className="text-[10px] text-red-500 font-bold uppercase mt-1 animate-pulse tracking-widest">
                Opponent Disconnected!
              </span>
            )}
          </div>
        )}

        <div className="px-4 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-gray-400">
          Mode: <span className="text-nexus-cyan">{mode}</span>
        </div>
      </div>

      <div className="bg-nexus-dark/50 p-6 sm:p-12 rounded-3xl border border-white/5 flex flex-col items-center gap-8 w-full shadow-2xl relative overflow-hidden">
        <AnimatePresence>
          {opponentLeft && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-md p-8 text-center"
            >
              <div className="bg-white/5 border border-white/10 p-12 rounded-3xl flex flex-col items-center gap-6 shadow-2xl">
                <div className="text-6xl animate-bounce">📡</div>
                <div className="text-center space-y-2">
                  <h3 className="text-2xl font-black text-white italic uppercase">
                    Connection Lost
                  </h3>
                  <p className="text-gray-400 text-sm font-bold uppercase tracking-widest">
                    Your opponent has abandoned the game
                  </p>
                </div>
                <button
                  onClick={confirmLeave}
                  className="px-8 py-3 bg-red-500 text-white font-black rounded-xl hover:bg-red-600 transition-colors uppercase text-sm"
                >
                  Return to Hub
                </button>
              </div>
            </motion.div>
          )}

          {supabaseMissing && mode === "ONLINE" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md p-8 text-center"
            >
              <div className="h-20 w-20 rounded-full bg-red-500/20 flex items-center justify-center text-red-500 mb-6">
                <svg
                  className="w-10 h-10"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">
                Supabase Keys Required
              </h2>
              <p className="text-gray-400 mb-8 max-w-sm">
                To enable online play, please set up a Supabase project and add
                your keys to the{" "}
                <code className="text-nexus-cyan">.env.local</code> file.
              </p>
              <button
                onClick={() => setIsHub(true)}
                className="px-6 py-2 bg-white/10 text-white rounded-lg hover:bg-white/20 transition-colors"
              >
                Back to Hub
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {winner && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 backdrop-blur-md p-6 text-center"
            >
              <h2 className="text-4xl sm:text-6xl font-black mb-6">
                {winner === "Draw" ? (
                  <span className="text-gray-400">IT&apos;S A DRAW!</span>
                ) : (
                  <span
                    className={
                      winner === "X" ? "text-nexus-cyan" : "text-nexus-violet"
                    }
                  >
                    {winner === "X"
                      ? mode === "ONLINE"
                        ? mySymbol === "X"
                          ? username
                          : opponentName
                        : username
                      : mode === "ONLINE"
                      ? mySymbol === "O"
                        ? username
                        : opponentName
                      : "COMPUTER"}{" "}
                    WON!
                  </span>
                )}
              </h2>
              <button
                onClick={resetGame}
                disabled={amIReady}
                className={`px-8 py-3 bg-white text-black font-bold rounded-xl transition-all ${
                  amIReady ? "opacity-50 cursor-wait" : "hover:scale-105"
                }`}
              >
                {amIReady ? "Waiting for Opponent..." : "Play Again"}
              </button>
              {amIReady && !isOpponentReady && (
                <p className="mt-4 text-nexus-cyan font-bold text-sm animate-pulse">
                  Ready! Waiting for {opponentName}...
                </p>
              )}
              {isOpponentReady && !amIReady && (
                <p className="mt-4 text-green-500 font-bold text-sm animate-pulse">
                  {opponentName} is ready for a rematch!
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Leave Confirmation & Opponent Left Modals */}
        <AnimatePresence>
          {showLeaveConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-nexus-dark border border-white/10 p-8 rounded-[2rem] max-w-sm w-full text-center shadow-2xl"
              >
                <h3 className="text-2xl font-black text-white mb-4 italic">
                  ABANDON GAME?
                </h3>
                <p className="text-gray-400 text-sm mb-8 font-medium">
                  You will lose your series score and disconnect from your
                  opponent.
                </p>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={confirmLeave}
                    className="w-full py-4 bg-red-500 text-white font-black rounded-xl hover:bg-red-600 transition-colors uppercase tracking-widest"
                  >
                    Yes, Finalize Leave
                  </button>
                  <button
                    onClick={() => setShowLeaveConfirm(false)}
                    className="w-full py-4 bg-white/5 text-white font-black rounded-xl border border-white/10 hover:bg-white/10 transition-colors uppercase tracking-widest"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {opponentLeft && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-nexus-dark border border-nexus-violet/30 p-8 rounded-[2rem] max-w-sm w-full text-center shadow-2xl"
              >
                <div className="h-16 w-16 bg-nexus-violet/20 rounded-full flex items-center justify-center mx-auto mb-6 text-nexus-violet italic font-black text-2xl">
                  !
                </div>
                <h3 className="text-2xl font-black text-white mb-4 italic uppercase tracking-tighter">
                  Opponent Left
                </h3>
                <p className="text-gray-400 text-sm mb-8 font-medium">
                  {opponentName} has abandoned the match.
                </p>
                <button
                  onClick={confirmLeave}
                  className="w-full py-4 bg-nexus-violet text-white font-black rounded-xl hover:scale-105 transition-transform uppercase tracking-widest leading-none"
                >
                  Return to Base
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-12 mb-4">
          <div
            className={`flex flex-col items-center gap-2 transition-opacity ${
              isXNext && !winner ? "opacity-100" : "opacity-30"
            }`}
          >
            <div className="h-12 w-12 rounded-xl bg-nexus-cyan/20 border border-nexus-cyan/50 flex items-center justify-center font-black text-nexus-cyan text-xl">
              X
            </div>
            <span className="text-xs font-bold">
              {mode === "ONLINE"
                ? mySymbol === "X"
                  ? username
                  : opponentName
                : username}
            </span>
          </div>
          <div className="text-2xl font-black text-white/10">VS</div>
          <div
            className={`flex flex-col items-center gap-2 transition-opacity ${
              !isXNext && !winner ? "opacity-100" : "opacity-30"
            }`}
          >
            <div className="h-12 w-12 rounded-xl bg-nexus-violet/20 border border-nexus-violet/50 flex items-center justify-center font-black text-nexus-violet text-xl">
              O
            </div>
            <span className="text-xs font-bold">
              {mode === "CPU"
                ? "CPU"
                : mode === "ONLINE"
                ? mySymbol === "O"
                  ? username
                  : opponentName
                : "Opponent"}
            </span>
          </div>
        </div>

        {isSearching ? (
          <div className="h-[400px] flex flex-col items-center justify-center text-center gap-4">
            <div className="h-16 w-16 border-4 border-nexus-cyan border-t-transparent rounded-full animate-spin" />
            <h3 className="text-xl font-bold">Matching Players...</h3>
            <p className="text-gray-500 text-sm max-w-xs">
              Waiting for an opponent to join. You&apos;ll move as{" "}
              <span className="text-nexus-cyan">X</span>.
            </p>
          </div>
        ) : (
          <TicTacToeBoard
            board={board}
            onSquareClick={handleSquareClick}
            winningLine={winningLine}
            disabled={
              winner !== null ||
              (mode === "CPU" && !isXNext) ||
              (mode === "ONLINE" && (isXNext ? "X" : "O") !== mySymbol)
            }
          />
        )}
      </div>
    </div>
  );
}
