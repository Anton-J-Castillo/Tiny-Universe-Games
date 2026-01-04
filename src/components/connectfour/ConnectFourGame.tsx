"use client";

import { useState, useCallback, useEffect } from "react";
import { ConnectFourBoard } from "./ConnectFourBoard";
import {
  createEmptyBoard,
  dropDisc,
  checkWinner,
  getBestMove,
  Board,
  Player,
} from "@/lib/connectfour/logic";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/components/auth/AuthContext";
import { supabase } from "@/lib/supabase";
import Link from "next/link";

type GameMode = "CPU" | "ONLINE" | null;
type Difficulty = "Easy" | "Medium" | "Hard";

export default function ConnectFourGame() {
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [isHub, setIsHub] = useState(true);
  const [mode, setMode] = useState<GameMode>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [board, setBoard] = useState<Board>(createEmptyBoard());
  const [currentPlayer, setCurrentPlayer] = useState<Player>("R");
  const [winner, setWinner] = useState<Player | "Draw" | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [amIReady, setAmIReady] = useState(false);
  const [isOpponentReady, setIsOpponentReady] = useState(false);

  // Online Match State
  const [gameId, setGameId] = useState<string | null>(null);
  const [mySymbol, setMySymbol] = useState<Player | null>(null);
  const [opponentName, setOpponentName] = useState<string>("");
  const [supabaseMissing] = useState(
    () =>
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  const resetGameLocally = useCallback(() => {
    setBoard(createEmptyBoard());
    setCurrentPlayer("R");
    setWinner(null);
    setAmIReady(false);
    setIsOpponentReady(false);
  }, []);

  const resetGame = useCallback(() => {
    if (mode !== "ONLINE") {
      resetGameLocally();
      return;
    }

    if (gameId && mode === "ONLINE" && !supabaseMissing) {
      setAmIReady(true);
      supabase
        .channel(gameId)
        .send({
          type: "broadcast",
          event: "rematch_ready",
          payload: { username },
        });
    }
  }, [gameId, mode, resetGameLocally, supabaseMissing, username]);

  const handleColumnClick = useCallback(
    (col: number) => {
      if (winner || isSearching) return;

      if (mode === "CPU" && currentPlayer !== "R") return;
      if (mode === "ONLINE" && currentPlayer !== mySymbol) return;

      const newBoard = dropDisc(board, col, currentPlayer);
      if (!newBoard) return;

      if (mode === "ONLINE" && gameId && !supabaseMissing) {
        supabase.channel(gameId).send({
          type: "broadcast",
          event: "move",
          payload: { col, player: currentPlayer },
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
    [
      board,
      currentPlayer,
      winner,
      isSearching,
      mode,
      mySymbol,
      gameId,
      supabaseMissing,
    ]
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
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [mode, currentPlayer, board, winner, difficulty]);

  // Online Matchmaking
  useEffect(() => {
    if (mode !== "ONLINE" || isHub || supabaseMissing || !!gameId) return;

    const matchmakingChannel = supabase.channel("connectfour-matchmaking");

    matchmakingChannel
      .on("broadcast", { event: "match" }, ({ payload }) => {
        if (payload.opponent === username && !gameId) {
          setGameId(payload.gameId);
          setMySymbol("Y");
          setOpponentName(payload.inviter);
          setIsSearching(false);
        }
      })
      .on("broadcast", { event: "search" }, ({ payload }) => {
        if (payload.username !== username && !gameId) {
          const newGameId = payload.channelId;
          setGameId(newGameId);
          setMySymbol("R");
          setOpponentName(payload.username);
          setIsSearching(false);

          matchmakingChannel.send({
            type: "broadcast",
            event: "match",
            payload: {
              gameId: newGameId,
              opponent: payload.username,
              inviter: username,
            },
          });
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && isSearching) {
          const channelId = `c4-${Math.random().toString(36).substr(2, 9)}`;
          matchmakingChannel.send({
            type: "broadcast",
            event: "search",
            payload: { username, channelId },
          });
        }
      });

    return () => {
      supabase.removeChannel(matchmakingChannel);
    };
  }, [mode, isHub, isSearching, gameId, supabaseMissing, username]);

  const [onlinePlayers, setOnlinePlayers] = useState(0);

  // Online Listeners
  useEffect(() => {
    if (supabaseMissing) return;

    const channel = supabase.channel("connectfour-global", {
      config: { presence: { key: username || "anonymous" } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setOnlinePlayers(Object.keys(state).length);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabaseMissing, username]);

  // Online Listeners
  useEffect(() => {
    if (mode !== "ONLINE" || !gameId || supabaseMissing) return;

    const channel = supabase.channel(gameId);
    channel
      .on("broadcast", { event: "move" }, ({ payload }) => {
        if (payload.player !== mySymbol) {
          const newBoard = dropDisc(board, payload.col, payload.player);
          if (newBoard) {
            setBoard(newBoard);
            const result = checkWinner(newBoard);
            if (result) setWinner(result);
            else setCurrentPlayer(payload.player === "R" ? "Y" : "R");
          }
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
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [
    mode,
    gameId,
    board,
    mySymbol,
    supabaseMissing,
    username,
    resetGameLocally,
  ]);

  // Handle mutual rematch
  useEffect(() => {
    if (amIReady && isOpponentReady) {
      // Small timeout to allow state to settle or just use a flag
      const timer = setTimeout(() => {
        resetGameLocally();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [amIReady, isOpponentReady, resetGameLocally]);

  if (isHub) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8 px-4">
        <div className="text-center space-y-4">
          <h1 className="text-5xl font-black bg-linear-to-r from-nexus-blue to-nexus-cyan bg-clip-text text-transparent italic tracking-tighter">
            CONNECT FOUR
          </h1>
          <p className="text-gray-400 font-medium tracking-widest text-sm">
            CHOOSE YOUR CHALLENGE
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-xl">
          <div className="p-6 rounded-3xl bg-white/5 border border-white/10 flex flex-col gap-6">
            <div className="text-nexus-blue font-black text-2xl uppercase tracking-tighter">
              VS Computer
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-2">
                Difficulty
              </p>
              <div className="flex gap-2">
                {(["Easy", "Medium", "Hard"] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => setDifficulty(d)}
                    className={`flex-1 py-2 rounded-xl text-xs font-black transition-all border ${
                      difficulty === d
                        ? "bg-nexus-blue border-nexus-blue text-white shadow-[0_0_15px_rgba(59,130,246,0.3)]"
                        : "bg-white/5 border-white/10 text-gray-500 hover:bg-white/10"
                    }`}
                  >
                    {d.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => {
                setMode("CPU");
                setIsHub(false);
              }}
              className="py-4 rounded-xl bg-linear-to-r from-nexus-blue to-nexus-blue/60 text-white font-black uppercase tracking-widest hover:scale-[1.02] transition-all shadow-lg"
            >
              Start Game
            </button>
          </div>

          <button
            onClick={() => {
              setMode("ONLINE");
              setIsSearching(true);
              setIsHub(false);
            }}
            disabled={isSearching || !user}
            className={`p-6 rounded-3xl border transition-all text-left flex flex-col justify-between group ${
              user
                ? "bg-white/5 border-white/10 hover:border-nexus-cyan/50 hover:bg-white/10"
                : "bg-black/40 border-dashed border-white/5 opacity-50 cursor-not-allowed"
            }`}
          >
            <div>
              <div className="text-nexus-cyan font-black text-2xl uppercase tracking-tighter flex items-center justify-between">
                ONLINE BATTLE
                {isSearching && (
                  <div className="h-3 w-3 rounded-full bg-nexus-cyan animate-ping" />
                )}
              </div>
              <p className="text-gray-500 text-xs font-medium mt-2 leading-relaxed">
                Connect four across the world. Battle for supremacy.
              </p>
            </div>
            <div className="text-nexus-cyan font-black text-sm uppercase tracking-widest mt-8 group-hover:translate-x-2 transition-transform">
              {user
                ? isSearching
                  ? "Searching..."
                  : "Join Queue →"
                : "Login to Play Online"}
            </div>
          </button>
        </div>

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
            setIsHub(true);
            setMode(null);
            setGameId(null);
            setIsSearching(false);
            resetGameLocally();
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

        <div className="flex flex-col items-end gap-1">
          {mode === "ONLINE" ? (
            <div className="text-xs font-black text-nexus-violet bg-nexus-violet/10 px-4 py-1.5 rounded-full border border-nexus-violet/30 uppercase tracking-widest">
              Opponent: {opponentName || "Connecting..."}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[10px] font-black text-nexus-cyan uppercase tracking-widest bg-nexus-cyan/5 px-3 py-1.5 rounded-full border border-nexus-cyan/20">
              <div className="h-1.5 w-1.5 rounded-full bg-nexus-cyan animate-pulse" />
              {onlinePlayers} Playing Solo
            </div>
          )}
          <div className="text-sm font-black text-white uppercase tracking-tighter">
            {mode === "CPU"
              ? `VS Computer (${difficulty})`
              : `VS ${opponentName || "Connecting..."}`}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-8 w-full relative">
        {/* Turn Indicator */}
        {!winner && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`px-6 py-2 rounded-full border text-xs font-black uppercase tracking-widest shadow-lg ${
              currentPlayer === "R"
                ? "bg-red-500/10 border-red-500/30 text-red-500"
                : "bg-yellow-500/10 border-yellow-500/30 text-yellow-500"
            }`}
          >
            {mode === "ONLINE"
              ? currentPlayer === mySymbol
                ? "YOUR TURN"
                : `${opponentName.toUpperCase()}'S TURN`
              : currentPlayer === "R"
              ? "YOUR TURN"
              : "COMPUTER IS THINKING..."}
          </motion.div>
        )}

        {isSearching ? (
          <div className="w-full h-[400px] flex flex-col items-center justify-center bg-white/5 border border-white/10 rounded-3xl gap-6 animate-in fade-in zoom-in duration-500">
            <div className="relative">
              <div className="h-24 w-24 border-4 border-nexus-cyan/20 border-t-nexus-cyan rounded-full animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-12 w-12 bg-nexus-cyan/20 rounded-full animate-pulse" />
              </div>
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-2xl font-black text-white italic tracking-tight">
                MATCHING PLAYERS...
              </h3>
              <p className="text-gray-500 text-sm font-bold uppercase tracking-widest">
                Waiting for opponent to join
              </p>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-nexus-cyan/10 border border-nexus-cyan/30 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-nexus-cyan opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-nexus-cyan"></span>
              </span>
              <span className="text-[10px] text-nexus-cyan font-black uppercase tracking-tighter">
                {onlinePlayers} Players Online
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

        {/* Victory Overlay */}
        <AnimatePresence>
          {winner && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md rounded-3xl p-8 text-center"
            >
              <h2
                className={`text-6xl font-black mb-6 italic tracking-tighter ${
                  winner === "R"
                    ? "text-red-500"
                    : winner === "Y"
                    ? "text-yellow-500"
                    : "text-gray-400"
                }`}
              >
                {winner === "Draw"
                  ? "STALEMATE"
                  : winner === (mode === "ONLINE" ? mySymbol : "R")
                  ? "VICTORY"
                  : "DEFEATED"}
              </h2>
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
                  Ready! Waiting for {opponentName}...
                </p>
              )}
              {isOpponentReady && !amIReady && (
                <p className="mt-4 text-yellow-500 font-bold text-sm animate-pulse">
                  {opponentName} is ready for a rematch!
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
