"use client";

import { useState, useEffect, useCallback, startTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getDailyWord, getRandomWord } from "@/lib/wordle/words";
import { useAuth } from "@/components/auth/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  submitWordleScore,
  getLeaderboard,
  WordleScore,
} from "@/lib/wordle/leaderboard";

type LetterState = "correct" | "present" | "absent" | "empty";

const MAX_GUESSES = 6;
const WORD_LENGTH = 5;

const KEYS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "⌫"],
];

export default function WordleGame() {
  const { user } = useAuth();
  const [mode, setMode] = useState<"daily" | "endless">("daily");
  const [targetWord, setTargetWord] = useState("");
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState("");
  const [gameOver, setGameOver] = useState(false);
  const [gameResult, setGameResult] = useState<"won" | "lost" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<WordleScore[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState(0);

  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";
  const supabaseMissing =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const refreshLeaderboard = useCallback(async () => {
    const { data } = await getLeaderboard(mode);
    if (data) setLeaderboard(data);
  }, [mode]);

  const submitToLeaderboard = useCallback(
    async (numGuesses: number) => {
      if (!user) return;
      const username =
        user.user_metadata?.username || user.email?.split("@")[0] || "Player";

      const { error } = await submitWordleScore(
        user.id,
        username,
        numGuesses,
        mode,
      );

      if (error) {
        console.error("Failed to submit score:", error);
        setMessage(`Error: ${error}`);
      } else {
        setMessage("Score submitted to leaderboard!");
      }

      refreshLeaderboard();
    },
    [user, mode, refreshLeaderboard],
  );

  // Load Initial Word
  const startNewGame = useCallback(() => {
    if (mode === "daily") {
      const word = getDailyWord();
      setTargetWord(word);
      const saved = localStorage.getItem(`wordle-${new Date().toDateString()}`);
      if (saved) {
        try {
          const { guesses: savedGuesses, result } = JSON.parse(saved);
          setGuesses(savedGuesses);
          if (result) {
            setGameOver(true);
            setGameResult(result);
          } else {
            setGameOver(false);
            setGameResult(null);
          }
        } catch {
          setGuesses([]);
          setGameOver(false);
          setGameResult(null);
        }
      } else {
        setGuesses([]);
        setGameOver(false);
        setGameResult(null);
      }
    } else {
      // Endless Mode
      const savedEndless = localStorage.getItem("wordle-endless");
      if (savedEndless) {
        try {
          const {
            guesses: savedGuesses,
            targetWord: savedWord,
            result,
          } = JSON.parse(savedEndless);
          if (savedWord) setTargetWord(savedWord);
          else setTargetWord(getRandomWord());

          setGuesses(savedGuesses || []);

          if (result) {
            setGameOver(true);
            setGameResult(result);
          } else {
            setGameOver(false);
            setGameResult(null);
          }
        } catch {
          setTargetWord(getRandomWord());
          setGuesses([]);
          setGameOver(false);
          setGameResult(null);
        }
      } else {
        setTargetWord(getRandomWord());
        setGuesses([]);
        setGameOver(false);
        setGameResult(null);
      }
      setCurrentGuess("");
    }
    setMessage(null); // Clear any messages when starting a new game
  }, [mode]);

  useEffect(() => {
    // Satisfy React 18+ lint by deferring state updates slightly on mount
    const timer = setTimeout(() => {
      refreshLeaderboard();
      startNewGame();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshLeaderboard, startNewGame]);

  useEffect(() => {
    startTransition(() => {
      startNewGame();
      refreshLeaderboard();
    });
  }, [mode, startNewGame, refreshLeaderboard]);

  // Presence Tracking
  useEffect(() => {
    if (supabaseMissing) return;

    const channel = supabase.channel("wordle-global", {
      config: { presence: { key: username } },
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

  const getLetterState = (guess: string, charIndex: number): LetterState => {
    const char = guess[charIndex];
    if (char === targetWord[charIndex]) return "correct";
    if (targetWord.includes(char)) return "present";
    return "absent";
  };

  const submitGuess = useCallback(() => {
    if (currentGuess.length !== WORD_LENGTH) {
      setMessage("Not enough letters");
      setTimeout(() => setMessage(null), 2000);
      return;
    }

    const newGuesses = [...guesses, currentGuess];
    setGuesses(newGuesses);
    setCurrentGuess("");

    let result: "won" | "lost" | null = null;
    if (currentGuess === targetWord) {
      result = "won";
      setGameOver(true);
      setGameResult("won");
      setMessage("Splendid!");
      submitToLeaderboard(newGuesses.length);
    } else if (newGuesses.length >= MAX_GUESSES) {
      result = "lost";
      setGameOver(true);
      setGameResult("lost");
      setMessage(`The word was ${targetWord}`);
      if (mode === "daily") refreshLeaderboard();
    }

    if (mode === "daily") {
      localStorage.setItem(
        `wordle-${new Date().toDateString()}`,
        JSON.stringify({
          guesses: newGuesses,
          result,
        }),
      );
    } else {
      localStorage.setItem(
        "wordle-endless",
        JSON.stringify({
          guesses: newGuesses,
          targetWord, // Must persist target word for endless!
          result,
        }),
      );
    }
  }, [
    currentGuess,
    guesses,
    targetWord,
    mode,
    submitToLeaderboard,
    refreshLeaderboard,
  ]);

  const onKeyPress = useCallback(
    (key: string) => {
      if (gameOver) return;

      if (key === "ENTER") {
        submitGuess();
      } else if (key === "⌫" || key === "BACKSPACE") {
        setCurrentGuess((prev) => prev.slice(0, -1));
      } else if (currentGuess.length < WORD_LENGTH && /^[A-Z]$/.test(key)) {
        setCurrentGuess((prev) => prev + key);
      }
    },
    [currentGuess, gameOver, submitGuess],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      onKeyPress(e.key.toUpperCase());
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onKeyPress]);

  return (
    <div className="flex flex-col lg:flex-row items-center lg:items-start justify-center gap-12 w-full max-w-6xl mx-auto py-8 text-foreground px-4 bg-background">
      {/* Game Area */}
      <div className="flex flex-col items-center gap-8 w-full max-w-lg">
        {/* Mode Toggle */}
        <div className="flex bg-card p-1 rounded-2xl border-4 border-border shadow-sm items-center gap-2">
          <button
            onClick={() => setMode("daily")}
            className={`px-6 py-2 rounded-xl text-xs font-black transition-all ${
              mode === "daily"
                ? "bg-kid-green text-white shadow-lg"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            DAILY
          </button>
          <button
            onClick={() => setMode("endless")}
            className={`px-6 py-2 rounded-xl text-xs font-black transition-all ${
              mode === "endless"
                ? "bg-kid-purple text-white shadow-lg"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            ENDLESS
          </button>

          {process.env.NODE_ENV === "development" && mode === "daily" && (
            <button
              onClick={() => {
                localStorage.removeItem(`wordle-${new Date().toDateString()}`);
                localStorage.removeItem("wordle-endless");
                window.location.reload();
              }}
              className="px-3 py-2 rounded-xl text-[8px] font-black bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 transition-all"
            >
              DEBUG: RESET DAILY
            </button>
          )}
        </div>

        <div className="text-center space-y-2">
          <h1
            className={`text-4xl font-black bg-linear-to-r bg-clip-text text-transparent ${
              mode === "daily"
                ? "from-green-400 to-emerald-500"
                : "from-nexus-violet to-nexus-blue"
            }`}
          >
            {mode === "daily" ? "WORDLE DAILY" : "WORDLE ENDLESS"}
          </h1>
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
            {mode === "daily"
              ? `PST Reset at Midnight • ${new Date().toLocaleDateString()}`
              : "Play as many as you want!"}
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-rows-6 gap-2">
          {Array.from({ length: MAX_GUESSES }).map((_, i) => {
            const guess =
              guesses[i] || (i === guesses.length ? currentGuess : "");
            const isSubmitted = i < guesses.length;

            return (
              <div key={i} className="flex gap-2">
                {Array.from({ length: WORD_LENGTH }).map((_, j) => {
                  const char = guess[j] || "";
                  const state = isSubmitted
                    ? getLetterState(guess, j)
                    : char
                      ? "active"
                      : "empty";

                  return (
                    <motion.div
                      key={j}
                      initial={false}
                      animate={isSubmitted ? { rotateX: 360 } : {}}
                      transition={{ delay: j * 0.1 }}
                      className={`h-14 w-14 sm:h-16 sm:w-16 border-2 flex items-center justify-center text-2xl sm:text-3xl font-black rounded-lg transition-colors duration-500 ${
                        state === "correct"
                          ? "bg-green-500 border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.3)]"
                          : state === "present"
                            ? "bg-yellow-500 border-yellow-500"
                            : state === "absent"
                              ? "bg-gray-700 border-gray-700"
                              : state === "active"
                                ? mode === "daily"
                                  ? "border-nexus-cyan scale-105"
                                  : "border-nexus-violet scale-105"
                                : "border-border bg-muted"
                      }`}
                    >
                      {char}
                    </motion.div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <AnimatePresence>
          {(message || (gameOver && mode === "endless")) && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4"
            >
              <div
                className={`px-6 py-2 rounded-xl border text-sm font-bold shadow-2xl ${
                  gameResult === "won"
                    ? "bg-green-500/20 border-green-500 text-green-400"
                    : gameResult === "lost"
                      ? "bg-red-500/20 border-red-500 text-red-400"
                      : "bg-white text-black"
                }`}
              >
                {message ||
                  (gameResult === "won"
                    ? "Well Done!"
                    : `The word was ${targetWord}`)}
              </div>

              {gameOver && mode === "endless" && (
                <button
                  onClick={startNewGame}
                  className="px-8 py-3 bg-linear-to-r from-nexus-violet to-nexus-blue rounded-xl font-black text-xs hover:scale-105 transition-all shadow-lg"
                >
                  NEXT WORD
                </button>
              )}

              {gameOver && mode === "daily" && user && (
                <button
                  onClick={() => submitToLeaderboard(guesses.length)}
                  className="px-8 py-3 bg-linear-to-r from-green-400 to-green-600 rounded-xl font-black text-xs hover:scale-105 transition-all shadow-lg"
                >
                  SUBMIT TO LEADERBOARD
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Keyboard */}
        <div className="w-full flex flex-col gap-2 mt-2">
          {KEYS.map((row, i) => (
            <div key={i} className="flex justify-center gap-1 sm:gap-2">
              {row.map((key) => {
                let keyState: string = "empty";
                guesses.forEach((g) => {
                  for (let idx = 0; idx < g.length; idx++) {
                    if (g[idx] === key) {
                      const s = getLetterState(g, idx);
                      if (s === "correct") {
                        keyState = "correct";
                      } else if (s === "present" && keyState !== "correct") {
                        keyState = "present";
                      } else if (s === "absent" && keyState === "empty") {
                        keyState = "absent";
                      }
                    }
                  }
                });

                return (
                  <button
                    key={key}
                    onClick={() => onKeyPress(key)}
                    className={`h-12 sm:h-14 ${
                      key.length > 1 ? "px-4" : "flex-1"
                    } rounded-lg font-bold text-[10px] sm:text-sm transition-all active:scale-95 ${
                      keyState === "correct"
                        ? "bg-green-500 shadow-[0_4px_0_rgb(21,128,61)]"
                        : keyState === "present"
                          ? "bg-yellow-500 shadow-[0_4px_0_rgb(161,98,7)]"
                          : keyState === "absent"
                            ? "bg-gray-800 text-gray-500 shadow-[0_4px_0_rgb(31,41,55)]"
                            : "bg-nexus-cyan/10 hover:bg-nexus-cyan/20 border border-nexus-cyan/30 text-nexus-cyan shadow-[0_4px_0_rgba(0,210,255,0.2)]"
                    }`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Leaderboard Area */}
      <div className="w-full max-w-sm lg:sticky lg:top-24 h-fit bg-card rounded-3xl border-4 border-border p-8 shadow-xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-xl font-black text-white">Leaderboard</h2>
            <div className="flex items-center gap-4">
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                {mode === "daily" ? "Top Daily Players" : "All-Time Top Scores"}
              </p>
              <div className="flex items-center gap-1.5 text-[8px] font-black text-nexus-cyan uppercase tracking-widest bg-nexus-cyan/5 px-2 py-0.5 rounded-full border border-nexus-cyan/20">
                <div className="h-1 w-1 rounded-full bg-nexus-cyan animate-pulse" />
                {onlinePlayers} Live
              </div>
            </div>
          </div>
          <div className="h-8 w-8 rounded-full bg-nexus-cyan/20 flex items-center justify-center text-nexus-cyan animate-pulse">
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
              />
            </svg>
          </div>
        </div>

        <div className="space-y-3">
          {leaderboard.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-600 text-sm italic">No entries yet.</p>
              <p className="text-gray-600 text-xs">Be the first to win!</p>
            </div>
          ) : (
            leaderboard.map((score, i) => (
              <div
                key={i}
                className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                  score.username ===
                  (user?.user_metadata?.username || user?.email?.split("@")[0])
                    ? "bg-nexus-cyan/10 border-nexus-cyan/50 shadow-[0_0_10px_rgba(6,182,212,0.1)]"
                    : "bg-white/5 border-white/5"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs font-black w-4 ${
                      i < 3 ? "text-nexus-cyan" : "text-gray-600"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="text-sm font-bold text-gray-300">
                    {score.username}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-xs font-black text-white">
                    {mode === "daily"
                      ? `${score.guesses} Tries`
                      : `${score.points} Points`}
                  </span>
                  {mode === "daily" && score.completed_at && (
                    <span className="text-[8px] text-gray-600 uppercase">
                      {new Date(score.completed_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
