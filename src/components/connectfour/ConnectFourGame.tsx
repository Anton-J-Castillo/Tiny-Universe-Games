"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { supabase } from "@/lib/supabase";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  createEmptyBoard,
  dropDisc,
  checkWinner,
  getBestMove,
  Player,
  Board,
} from "@/lib/connectfour/logic";
import { ConnectFourBoard } from "./ConnectFourBoard";

export default function ConnectFourGame() {
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [mode, setMode] = useState<"CPU" | "ONLINE" | null>(null);
  const [board, setBoard] = useState<Board>(createEmptyBoard());
  const [currentPlayer, setCurrentPlayer] = useState<Player>("R");
  const [winner, setWinner] = useState<Player | "Draw" | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [amIReady, setAmIReady] = useState(false);
  const [isOpponentReady, setIsOpponentReady] = useState(false);
  const [seriesScore, setSeriesScore] = useState({ me: 0, opponent: 0 });
  const [scoreCounted, setScoreCounted] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [opponentLeft, setOpponentLeft] = useState(false);

  // Online Match State
  const [gameId, setGameId] = useState<string | null>(null);
  const [mySymbol, setMySymbol] = useState<Player | null>(null);
  const [opponentName, setOpponentName] = useState<string>("");
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">(
    "Medium"
  );
  const [onlinePlayers, setOnlinePlayers] = useState(0);

  const supabaseMissing =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const resetGameLocally = useCallback(() => {
    setBoard(createEmptyBoard());
    setCurrentPlayer("R");
    setWinner(null);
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

  const handleColumnClick = useCallback(
    (col: number) => {
      if (winner || (mode === "ONLINE" && currentPlayer !== mySymbol)) return;

      const newBoard = dropDisc(board, col, currentPlayer);
      if (!newBoard) return;

      if (mode === "ONLINE" && gameId && !supabaseMissing) {
        supabase.channel(gameId).send({
          type: "broadcast",
          event: "move",
          payload: { col, player: mySymbol },
        });
      }

      setBoard(newBoard);
      const result = checkWinner(newBoard);
      if (result) {
        setWinner(result);
      } else {
        setCurrentPlayer(currentPlayer === "R" ? "Y" : "R");
      }
    },
    [board, currentPlayer, mode, mySymbol, gameId, winner, supabaseMissing]
  );

  // CPU Move logic
  useEffect(() => {
    if (mode === "CPU" && currentPlayer === "Y" && !winner) {
      const timer = setTimeout(() => {
        const col = getBestMove(board, "Y", difficulty);
        const newBoard = dropDisc(board, col, "Y");
        if (newBoard) {
          setBoard(newBoard);
          const result = checkWinner(newBoard);
          if (result) setWinner(result);
          else setCurrentPlayer("R");
        }
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [board, currentPlayer, mode, winner, difficulty]);

  const [isHub, setIsHub] = useState(true);

  // Presence Tracking
  useEffect(() => {
    if (supabaseMissing) return;

    const channel = supabase.channel("connectfour-presence", {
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
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabaseMissing, username, isSearching]);

  // --- PERSISTENCE & RECOVERY ---
  useEffect(() => {
    if (supabaseMissing || !user || !isHub) return;

    const savedGame = localStorage.getItem(`c4-room-${user.id}`);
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
        localStorage.removeItem(`c4-room-${user.id}`);
      }
    }
  }, [supabaseMissing, user, isHub]);

  useEffect(() => {
    if (gameId && user && mode === "ONLINE") {
      localStorage.setItem(
        `c4-room-${user.id}`,
        JSON.stringify({
          gameId,
          mySymbol,
          opponentName,
        })
      );
    } else if ((!gameId || mode !== "ONLINE") && user) {
      localStorage.removeItem(`c4-room-${user.id}`);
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

  // Online Listeners for Moves
  useEffect(() => {
    if (mode !== "ONLINE" || !gameId || supabaseMissing) return;

    const channel = supabase.channel(gameId, {
      config: { presence: { key: username } },
    });

    channel
      .on("broadcast", { event: "move" }, ({ payload }) => {
        if (payload.player !== mySymbol) {
          setBoard((prevBoard) => {
            const nextBoard = dropDisc(prevBoard, payload.col, payload.player);
            if (nextBoard) {
              const result = checkWinner(nextBoard);
              if (result) {
                setWinner(result);
              } else {
                setCurrentPlayer(mySymbol!);
              }
              return nextBoard;
            }
            return prevBoard;
          });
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
      .on("broadcast", { event: "REQUEST_SYNC" }, ({ payload }) => {
        if (payload.requester !== username) {
          channel.send({
            type: "broadcast",
            event: "SYNC_STATE",
            payload: {
              board,
              currentPlayer,
              winner,
              seriesScore,
              opponentName: username, // Send my name as opponent name
            },
          });
        }
      })
      .on("broadcast", { event: "SYNC_STATE" }, ({ payload }) => {
        setBoard(payload.board);
        setCurrentPlayer(payload.currentPlayer);
        setWinner(payload.winner);
        setSeriesScore({
          me: payload.seriesScore.opponent,
          opponent: payload.seriesScore.me,
        }); // Flip scores
        // If we didn't have opponent name yet (e.g. reload), might get it here
        if (!opponentName && payload.opponentName)
          setOpponentName(payload.opponentName);
      })
      .on("presence", { event: "leave" }, ({ leftPresences }) => {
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
    mode,
    gameId,
    supabaseMissing,
    resetGameLocally,
    username,
    isHub,
    isSearching,
    mySymbol,
    board, // Needed for sync state
    currentPlayer,
    winner,
    seriesScore,
    requestSync,
    opponentName,
  ]);

  // Handle mutual rematch
  useEffect(() => {
    if (amIReady && isOpponentReady) {
      const timer = setTimeout(() => {
        resetGameLocally();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [amIReady, isOpponentReady, resetGameLocally]);

  // Score Tracking for ConnectFour
  useEffect(() => {
    if (mode === "ONLINE" && winner && !scoreCounted) {
      const timer = setTimeout(() => {
        setScoreCounted(true);
        const isMeWinner = winner === mySymbol;
        if (isMeWinner) {
          setSeriesScore((prev) => ({ ...prev, me: prev.me + 1 }));
        } else if (winner !== "Draw") {
          setSeriesScore((prev) => ({ ...prev, opponent: prev.opponent + 1 }));
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [winner, mode, mySymbol, scoreCounted]);

  // Handle cross-page disconnects - Removing this as it conflicts with persistence
  // We rely on presence and manual leave
  /* 
  const disconnectRef = useRef({ gameId, mode, username, isHub });
  useEffect(() => { ... */

  const confirmLeave = () => {
    if (gameId && mode === "ONLINE" && !supabaseMissing) {
      // Clean leave
      supabase.channel(gameId).unsubscribe();
    }
    setIsHub(true);
    setMode(null);
    setGameId(null);
    setIsSearching(false);
    resetGameLocally();
    setSeriesScore({ me: 0, opponent: 0 });
    setShowLeaveConfirm(false);
    // Local storage trigger in effect will handle cleanup
  };

  // Matchmaking
  useEffect(() => {
    if (mode !== "ONLINE" || isHub || supabaseMissing || !!gameId) return;

    const matchmakingChannel = supabase.channel("connectfour-matchmaking");

    matchmakingChannel
      .on("broadcast", { event: "match_intent" }, ({ payload }) => {
        if (payload.target === username) {
          const id = payload.channelId;
          setGameId(id);
          setMySymbol("Y");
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
          setMySymbol("R");
          setOpponentName(payload.confirmer);
          setIsSearching(false);
          setIsHub(false);
        }
      })
      .on("broadcast", { event: "search" }, ({ payload }) => {
        // Only respond if I am also searching
        if (payload.username !== username && isSearching) {
          const id = `c4-${Math.random().toString(36).substr(2, 9)}`;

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
  }, [mode, isHub, isSearching, gameId, supabaseMissing, username]);

  if (isHub) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
        <div className="text-center space-y-4">
          <h1 className="text-4xl md:text-5xl font-black bg-linear-to-r from-red-500 to-yellow-500 bg-clip-text text-transparent italic tracking-tighter">
            CONNECT FOUR
          </h1>
          <p className="text-gray-400 font-medium italic">
            Get four in a row to win the universe.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-md">
          <button
            onClick={() => {
              setMode("CPU");
              setIsHub(false);
              resetGameLocally();
            }}
            className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-nexus-cyan/50 hover:bg-white/10 transition-all text-left group"
          >
            <div className="text-nexus-cyan font-black text-xl mb-1 italic">
              CPU BATTLE
            </div>
            <div className="text-gray-500 text-xs font-bold uppercase tracking-widest">
              Play vs the Machine
            </div>
          </button>

          <button
            onClick={() => {
              setMode("ONLINE");
              setIsSearching(true);
              setIsHub(false);
              resetGameLocally();
            }}
            disabled={isSearching || !user}
            className={`p-6 rounded-2xl border transition-all text-left group ${
              user
                ? "bg-white/5 border-white/10 hover:border-nexus-violet/50 hover:bg-white/10 shadow-lg"
                : "bg-black/40 border-dashed border-white/5 opacity-50 cursor-not-allowed"
            }`}
          >
            <div className="text-nexus-violet font-black text-xl mb-1 flex items-center justify-between italic">
              ONLINE BATTLE
              {isSearching && (
                <div className="h-2 w-2 rounded-full bg-nexus-violet animate-ping" />
              )}
            </div>
            <div className="text-gray-500 text-xs font-bold uppercase tracking-widest">
              {user
                ? isSearching
                  ? "Searching..."
                  : "Play with Friends"
                : "Login to Play Online"}
            </div>
          </button>
        </div>

        {mode === "CPU" && (
          <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
            {["Easy", "Medium", "Hard"].map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d as "Easy" | "Medium" | "Hard")}
                className={`px-4 py-1.5 rounded-lg text-[10px] font-black transition-all ${
                  difficulty === d
                    ? "bg-white text-black shadow-lg"
                    : "text-gray-500 hover:text-white"
                }`}
              >
                {d.toUpperCase()}
              </button>
            ))}
          </div>
        )}

        <Link
          href="/"
          className="text-gray-500 hover:text-white transition-colors text-sm font-bold mt-4"
        >
          Return to Hub
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 items-center max-w-4xl mx-auto w-full px-4">
      {/* Game Header */}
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
            className="w-4 h-4 mr-2"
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
          Leave Game
        </button>

        {mode === "ONLINE" && (
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-4 bg-white/5 px-6 py-2 rounded-2xl border border-white/10 shadow-xl backdrop-blur-md">
              <div className="flex flex-col items-center">
                <span className="text-[10px] text-gray-500 font-black uppercase tracking-widest">
                  YOU
                </span>
                <span className="text-xl font-black text-red-500 italic">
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
                <span className="text-xl font-black text-yellow-500 italic">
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

        <div className="flex flex-col items-end gap-1">
          {mode === "ONLINE" ? (
            <div className="text-xs font-black text-nexus-violet bg-nexus-violet/10 px-4 py-1.5 rounded-full border border-nexus-violet/30 uppercase tracking-widest">
              Opponent:{" "}
              <span className="text-white">
                {opponentName || "Matching..."}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[10px] font-black text-nexus-cyan uppercase tracking-widest bg-nexus-cyan/5 px-3 py-1.5 rounded-full border border-nexus-cyan/20">
              <div className="h-1.5 w-1.5 rounded-full bg-nexus-cyan animate-pulse" />
              {onlinePlayers} Players Online
            </div>
          )}
        </div>
      </div>

      <div className="bg-nexus-dark/50 p-4 sm:p-10 rounded-[2.5rem] border border-white/5 flex flex-col items-center gap-8 w-full shadow-2xl relative overflow-hidden">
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
                    Your opponent has abandoned the match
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
        </AnimatePresence>

        {/* Connection Status or Searching Overlay */}
        {isSearching ? (
          <div className="w-full h-[400px] flex flex-col items-center justify-center bg-white/5 border border-white/10 rounded-3xl gap-6 animate-in fade-in zoom-in duration-500">
            <div className="relative">
              <div className="h-24 w-24 border-4 border-nexus-violet/20 border-t-nexus-violet rounded-full animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-12 w-12 bg-nexus-violet/20 rounded-full animate-pulse" />
              </div>
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-2xl font-black text-white italic tracking-tight uppercase">
                MATCHING PLAYERS...
              </h3>
              <p className="text-gray-500 text-sm font-bold uppercase tracking-widest">
                Waiting for opponent to join
              </p>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-nexus-violet/10 border border-nexus-violet/30 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-nexus-violet opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-nexus-violet"></span>
              </span>
              <span className="text-[10px] text-nexus-violet font-black uppercase tracking-tighter">
                {onlinePlayers} Online Now
              </span>
            </div>
          </div>
        ) : (
          <ConnectFourBoard
            board={board}
            onColumnClick={handleColumnClick}
            disabled={
              !!winner ||
              (mode === "CPU" && currentPlayer === "Y") ||
              (mode === "ONLINE" && currentPlayer !== mySymbol)
            }
          />
        )}

        {/* Status indicator */}
        <AnimatePresence>
          {!winner && !isSearching && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className={`px-8 py-3 rounded-2xl font-black text-sm uppercase tracking-[0.2em] shadow-lg border-2 flex items-center gap-3 transition-colors duration-500 ${
                currentPlayer === "R"
                  ? "bg-red-500/10 text-red-500 border-red-500/20"
                  : "bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
              }`}
            >
              <div
                className={`h-2.5 w-2.5 rounded-full animate-pulse ${
                  currentPlayer === "R" ? "bg-red-500" : "bg-yellow-500"
                }`}
              />
              {mode === "ONLINE" && currentPlayer === mySymbol
                ? "Your Turn"
                : mode === "ONLINE"
                ? "Opponent's Turn"
                : `${currentPlayer === "R" ? "Red" : "Yellow"}'s Turn`}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Victory Overlay */}
        <AnimatePresence>
          {winner && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute inset-0 z-40 bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-center"
            >
              <h2
                className={`text-4xl sm:text-8xl font-black mb-2 italic tracking-tighter ${
                  winner === "R"
                    ? "text-red-500 drop-shadow-[0_0_20px_rgba(239,68,68,0.5)]"
                    : winner === "Y"
                    ? "text-yellow-500 drop-shadow-[0_0_20px_rgba(234,179,8,0.5)]"
                    : "text-gray-400"
                }`}
              >
                {winner === "Draw" ? "STALEMATE" : "VICTORY!"}
              </h2>
              <p className="text-white/60 font-black uppercase tracking-[0.3em] text-xs mb-10">
                {winner === "Draw"
                  ? "The board is full"
                  : `${winner === "R" ? "Red" : "Yellow"} Mastered the Gravity`}
              </p>

              <button
                onClick={resetGame}
                disabled={amIReady}
                className={`px-10 py-4 bg-white text-black font-black rounded-2xl transition-all shadow-xl text-lg uppercase tracking-widest ${
                  amIReady
                    ? "opacity-50 cursor-wait"
                    : "hover:scale-110 active:scale-95"
                }`}
              >
                {amIReady ? "Waiting..." : "Rematch"}
              </button>
              {amIReady && !isOpponentReady && (
                <p className="mt-4 text-nexus-cyan font-bold text-sm animate-pulse">
                  Ready! Waiting for {opponentName || "Opponent"}...
                </p>
              )}
              {isOpponentReady && !amIReady && (
                <p className="mt-4 text-yellow-500 font-bold text-sm animate-pulse">
                  {opponentName || "Opponent"} is ready for a rematch!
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
      </div>
    </div>
  );
}
