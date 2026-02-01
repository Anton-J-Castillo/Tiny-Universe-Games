"use client";

import React, { useState, useMemo, useCallback } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import DrawingCanvas, { DrawPath } from "./DrawingCanvas";
import { motion, AnimatePresence } from "framer-motion";
import { getPersistentGuestId } from "@/lib/multiplayer/identity";

type GamePhase = "HUB" | "SEARCHING" | "PLAYING" | "INTERMISSION" | "RESULT";

interface Guess {
  userId: string;
  username: string;
  text: string;
  correct: boolean;
}

interface DrawItRoomState extends Record<string, unknown> {
  currentDrawerId: string | null;
  nextDrawerId?: string | null;
  currentWord: string | null;
  round: number;
  guesses: Guess[];
  scores: Record<string, number>;
  usedDrawers: string[];
  lastPath: DrawPath | null;
  clearTrigger: number;
  undoTrigger: number;
  redoTrigger: number;
  canvasSnapshot?: string | null;
  roundStartedAt: number | null;
}

const WORDS = [
  "HELICOPTER",
  "ELEPHANT",
  "PENGUIN",
  "TELESCOPE",
  "RAINBOW",
  "SKELETON",
  "PUMPKIN",
  "GIRAFFE",
  "PYRAMID",
  "BICYCLE",
  "VOLCANO",
  "TRUMPET",
  "JAVA",
  "COMPASS",
  "TOASTER",
  "ROOSTER",
  "HAMMOCK",
  "WHISTLE",
  "DOLPHIN",
  "FEATHER",
  "BALLOON",
  "LANTERN",
  "TRACTOR",
  "PARROT",
  "ANCHOR",
  "ROCKET",
  "TURTLE",
  "CACTUS",
  "CANDLE",
  "GUITAR",
  "BANANA",
  "SPIDER",
  "BRIDGE",
  "CAMERA",
  "FLOWER",
  "ISLAND",
  "LADDER",
  "PENCIL",
  "TOMATO",
  "WINDOW",
  "BASKET",
  "CHEESE",
  "HAMMER",
  "NEEDLE",
  "PILLOW",
  "SNAKE",
  "SPOON",
  "SWORD",
  "TIGER",
  "WATCH",
  "ZEBRA",
  "APPLE",
  "BREAD",
  "CHAIR",
  "CLOCK",
  "CLOUD",
  "COOKIE",
  "DRUM",
  "EARTH",
  "FENCE",
  "FORK",
  "GHOST",
  "GLOVE",
  "GRAPE",
  "GRASS",
  "HEART",
  "HOUSE",
  "KITE",
  "LEMON",
  "LIGHT",
  "MOON",
  "MOUSE",
  "OCEAN",
  "ONION",
  "PANTS",
  "PHONE",
  "PIANO",
  "PLANE",
  "PLANT",
  "RADIO",
  "RIVER",
  "ROBOT",
  "SHIRT",
  "SHOE",
  "SNAIL",
  "SOCK",
  "STAR",
  "SUN",
  "TABLE",
  "TOOTH",
  "TRAIN",
  "TREE",
  "TRUCK",
  "WATER",
  "WHALE",
  "WHEEL",
  "WINGS",
  "WORLD",
  "WORM",
  "DIAMOND",
  "SUBMARINE",
  "POPCORN",
  "FIREWORKS",
  "ASTRONAUT",
  "KANGAROO",
  "JUNGLE",
  "KITCHEN",
  "PIZZA",
  "BURGER",
  "SUSHI",
  "KITTEN",
  "PUPPY",
  "DRAGON",
  "UNICORN",
  "WIZARD",
  "SHIELD",
  "HELMET",
  "CASTLE",
];

export default function DrawItGame() {
  const { user } = useAuth();
  const [userId] = useState(() => user?.id || getPersistentGuestId());
  const username = useMemo(() => {
    return (
      user?.user_metadata?.username ||
      user?.email?.split("@")[0] ||
      `Guest ${userId.split("-").pop()?.substring(0, 4).toUpperCase()}`
    );
  }, [user, userId]);

  const {
    room: dbRoom,
    players: dbPlayers,
    onlineCount,
    findOrCreateMatch,
    joinOrCreateRoom,
    updateRoom,
    updateRoomState,
    updateRoomStatus,
  } = useSupabaseGame<DrawItRoomState, Record<string, unknown>, string>(
    "drawit",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);
  const [guessInput, setGuessInput] = useState("");

  const [showLandscapeWarning, setShowLandscapeWarning] = useState(false);

  // Detect Mobile Portrait
  React.useEffect(() => {
    const checkOrientation = () => {
      // Check if already shown/dismissed this session
      if (sessionStorage.getItem("rotateWarningShown")) return;

      // Check if screen width is mobile-sized and in portrait
      const isMobile = window.innerWidth <= 768;
      const isPortrait = window.innerHeight > window.innerWidth;

      // Only show if we explicitly detect mobile portrait
      if (isMobile && isPortrait) {
        setShowLandscapeWarning(true);
      }
    };

    // Check on mount and resize
    checkOrientation();
    window.addEventListener("resize", checkOrientation);
    return () => window.removeEventListener("resize", checkOrientation);
  }, []);

  // Derived
  const phase = useMemo<GamePhase>(() => {
    if (!dbRoom) return internalSearching ? "SEARCHING" : "HUB";
    if (dbRoom.status === "LOBBY") return "HUB";
    if (dbRoom.status === "INTERMISSION") return "INTERMISSION";
    if (dbRoom.status === "FINISHED") return "RESULT";
    return "PLAYING";
  }, [dbRoom, internalSearching]);

  const isDrawer = useMemo(
    () => dbRoom?.state?.currentDrawerId === userId,
    [dbRoom?.state?.currentDrawerId, userId],
  );
  const currentWord = useMemo(
    () => dbRoom?.state?.currentWord || "",
    [dbRoom?.state?.currentWord],
  );
  const guesses = useMemo(
    () => dbRoom?.state?.guesses || [],
    [dbRoom?.state?.guesses],
  );
  const lastPath = useMemo(
    () => dbRoom?.state?.lastPath || null,
    [dbRoom?.state?.lastPath],
  );
  const clearTrigger = useMemo(
    () => (dbRoom?.state?.clearTrigger as number) || 0,
    [dbRoom?.state?.clearTrigger],
  );
  const undoTrigger = useMemo(
    () => (dbRoom?.state?.undoTrigger as number) || 0,
    [dbRoom?.state?.undoTrigger],
  );
  const redoTrigger = useMemo(
    () => (dbRoom?.state?.redoTrigger as number) || 0,
    [dbRoom?.state?.redoTrigger],
  );
  const canvasSnapshot = useMemo(
    () => (dbRoom?.state?.canvasSnapshot as string) || null,
    [dbRoom?.state?.canvasSnapshot],
  );
  const roundStartedAt = useMemo(
    () => (dbRoom?.state?.roundStartedAt as number) || null,
    [dbRoom?.state?.roundStartedAt],
  );

  const sortedPlayers = useMemo(() => {
    if (!dbPlayers) return [];
    return [...dbPlayers].sort((a, b) => {
      if (a.user_id === userId) return -1;
      if (b.user_id === userId) return 1;

      // DURING ACTUAL PLAY: Sort by score
      if (dbRoom?.status === "PLAYING" || dbRoom?.status === "INTERMISSION") {
        const scoreA = dbRoom?.state?.scores?.[a.user_id] || 0;
        const scoreB = dbRoom?.state?.scores?.[b.user_id] || 0;
        if (scoreB !== scoreA) return scoreB - scoreA;
      }

      // Hub or tie-breaker: Stable by ID (joined order would need joined_at, using ID as proxy)
      return a.user_id.localeCompare(b.user_id);
    });
  }, [dbPlayers, dbRoom?.state?.scores, dbRoom?.status, userId]);

  const [timeLeft, setTimeLeft] = useState(60);
  const intermissionTriggeredRef = React.useRef<number | null>(null);

  // Synced Round Timer
  React.useEffect(() => {
    if (phase !== "PLAYING" || !roundStartedAt) return;

    const interval = setInterval(async () => {
      const elapsed = Math.floor((Date.now() - roundStartedAt) / 1000);
      const remaining = Math.max(0, 60 - elapsed);
      setTimeLeft(remaining);

      if (
        remaining === 0 &&
        dbRoom?.host_id === userId &&
        intermissionTriggeredRef.current !== dbRoom?.state?.round
      ) {
        // Mark as triggered for this round
        intermissionTriggeredRef.current = dbRoom?.state?.round;

        // Logical extract for next word/drawer
        const roomScores = dbRoom?.state?.scores || {};
        const roomUsedDrawers = dbRoom?.state?.usedDrawers || [];
        const roomRound = dbRoom?.state?.round || 1;

        const usedDrawers = [...roomUsedDrawers];
        const available = dbPlayers.filter(
          (p) => !usedDrawers.includes(p.user_id),
        );

        let nextDrawerId: string;
        let nextUsedDrawers: string[];
        if (available.length > 0) {
          nextDrawerId =
            available[Math.floor(Math.random() * available.length)].user_id;
          nextUsedDrawers = [...usedDrawers, nextDrawerId];
        } else {
          nextDrawerId =
            dbPlayers[Math.floor(Math.random() * dbPlayers.length)].user_id;
          nextUsedDrawers = [nextDrawerId];
        }

        // ATOMIC FIX: Update BOTH nextDrawerId and Status in one hit
        await updateRoom({
          status: "INTERMISSION",
          state: { nextDrawerId },
        });

        setTimeout(async () => {
          await updateRoom({
            status: "PLAYING",
            state: {
              currentDrawerId: nextDrawerId,
              nextDrawerId: null, // Clear next drawer
              currentWord: WORDS[Math.floor(Math.random() * WORDS.length)],
              round: roomRound + 1,
              guesses: [],
              scores: roomScores,
              usedDrawers: nextUsedDrawers,
              lastPath: null,
              clearTrigger: Date.now(),
              canvasSnapshot: null,
              roundStartedAt: Date.now(),
            },
          });
        }, 5000);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [
    phase,
    roundStartedAt,
    dbRoom?.host_id,
    userId,
    dbPlayers,
    dbRoom?.state,
    updateRoom,
  ]);

  const handleStartGame = useCallback(async () => {
    if (dbPlayers.length < 1) return;
    const randomWord = WORDS[Math.floor(Math.random() * WORDS.length)];
    const initialScores: Record<string, number> = {};
    dbPlayers.forEach((p) => (initialScores[p.user_id] = 0));

    await updateRoom({
      status: "PLAYING",
      state: {
        currentDrawerId: userId,
        currentWord: randomWord,
        round: 1,
        guesses: [],
        scores: initialScores,
        usedDrawers: [userId],
        lastPath: null,
        clearTrigger: Date.now(),
        canvasSnapshot: null,
        undoTrigger: 0,
        redoTrigger: 0,
        roundStartedAt: Date.now(),
      },
    });
  }, [dbPlayers, userId, updateRoom]);

  const handleDraw = useCallback(
    (path: DrawPath) => {
      if (!isDrawer) return;
      updateRoom({ state: { lastPath: path } });
    },
    [isDrawer, updateRoom],
  );

  const handleGuess = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!guessInput.trim() || isDrawer) return;

      const isCorrect =
        guessInput.trim().toUpperCase() === currentWord.toUpperCase();
      const newGuesses: Guess[] = [
        ...guesses,
        { userId, username, text: guessInput.trim(), correct: isCorrect },
      ];

      await updateRoom({ state: { guesses: newGuesses } });
      setGuessInput("");

      if (isCorrect) {
        // Extract room state safely for updates
        const roomScores = dbRoom?.state?.scores || {};
        const roomUsedDrawers = dbRoom?.state?.usedDrawers || [];
        const roomRound = dbRoom?.state?.round || 1;
        const currentDrawer = dbRoom?.state?.currentDrawerId;

        const currentScores = { ...roomScores };
        currentScores[userId] = (currentScores[userId] || 0) + 10;
        if (currentDrawer) {
          currentScores[currentDrawer] =
            (currentScores[currentDrawer] || 0) + 5;
        }

        const usedDrawers = [...roomUsedDrawers];
        const available = dbPlayers.filter(
          (p) => !usedDrawers.includes(p.user_id),
        );

        let nextDrawerId: string;
        let nextUsedDrawers: string[];

        if (available.length > 0) {
          nextDrawerId =
            available[Math.floor(Math.random() * available.length)].user_id;
          nextUsedDrawers = [...usedDrawers, nextDrawerId];
        } else {
          nextDrawerId =
            dbPlayers[Math.floor(Math.random() * dbPlayers.length)].user_id;
          nextUsedDrawers = [nextDrawerId];
        }

        const nextWord = WORDS[Math.floor(Math.random() * WORDS.length)];

        // ATOMIC FIX: Update BOTH nextDrawerId and Status in one hit
        await updateRoom({
          status: "INTERMISSION",
          state: { nextDrawerId },
        });

        setTimeout(async () => {
          await updateRoom({
            status: "PLAYING",
            state: {
              currentDrawerId: nextDrawerId,
              nextDrawerId: null, // Clear next drawer
              currentWord: nextWord,
              round: roomRound + 1,
              guesses: [],
              scores: currentScores,
              usedDrawers: nextUsedDrawers,
              lastPath: null,
              clearTrigger: Date.now(),
              undoTrigger: 0,
              redoTrigger: 0,
              canvasSnapshot: null,
              roundStartedAt: Date.now(),
            },
          });
        }, 5000);
      }
    },
    [
      guessInput,
      isDrawer,
      currentWord,
      guesses,
      userId,
      username,
      updateRoom,
      dbPlayers,
      dbRoom?.state, // Use the state object directly since we destructure inside
    ],
  );

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-background min-h-[80vh]">
        <h1 className="text-6xl sm:text-8xl font-black italic tracking-tighter bg-linear-to-r from-nexus-cyan to-blue-500 bg-clip-text text-transparent uppercase text-center">
          DRAW IT
        </h1>

        {!dbRoom ? (
          <div className="flex flex-col md:flex-row gap-8 w-full max-w-4xl px-4">
            <button
              onClick={() => {
                const code = Math.random()
                  .toString(36)
                  .substring(2, 7)
                  .toUpperCase();
                joinOrCreateRoom(code);
              }}
              className="flex-1 group relative p-8 bg-card border-4 border-border rounded-[2rem] hover:scale-[1.02] transition-all text-left overflow-hidden shadow-sm"
            >
              <div className="absolute inset-0 bg-linear-to-br from-nexus-cyan/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10">
                <div className="text-3xl font-black italic text-nexus-cyan mb-2 text-center">
                  CREATE HUB
                </div>
                <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest text-center">
                  Host an art collective
                </div>
              </div>
            </button>

            <div className="flex-1 group relative p-8 bg-card border-4 border-border rounded-[2rem] hover:scale-[1.02] transition-all text-left shadow-sm">
              <div className="text-3xl font-black italic text-kid-green mb-6 text-center uppercase">
                Join Hub
              </div>
              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="ENTER CODE"
                  maxLength={5}
                  className="w-full bg-muted border-4 border-border rounded-xl px-4 py-3 text-center font-black tracking-[0.2em] text-foreground placeholder:text-muted-foreground/30 focus:outline-hidden focus:border-kid-green/50 transition-colors uppercase"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      joinOrCreateRoom(
                        (e.target as HTMLInputElement).value.toUpperCase(),
                      );
                    }
                  }}
                />
                <button
                  onClick={(e) => {
                    const input = e.currentTarget
                      .previousSibling as HTMLInputElement;
                    const code = input.value.trim().toUpperCase();
                    if (code.length === 5) {
                      joinOrCreateRoom(code);
                    } else {
                      alert("Please enter a valid 5-character mission code.");
                    }
                  }}
                  className="w-full py-3 bg-green-600 hover:bg-green-500 rounded-xl font-black uppercase tracking-widest text-xs transition-colors"
                >
                  INTERCEPT CHAIN
                </button>
              </div>
            </div>

            <button
              onClick={() => {
                setInternalSearching(true);
                findOrCreateMatch(8).then(() => setInternalSearching(false));
              }}
              className="flex-1 group relative p-8 bg-card border-4 border-kid-blue rounded-[2rem] hover:scale-[1.02] transition-all text-left overflow-hidden shadow-sm"
            >
              <div className="text-3xl font-black italic text-blue-500 mb-2 text-center uppercase">
                Quick Match
              </div>
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest text-center">
                {onlineCount} Artists Active
              </div>
            </button>
          </div>
        ) : (
          <div className="w-full max-w-4xl bg-card border-4 border-border rounded-[3rem] p-12 space-y-8 shadow-xl">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-black italic text-foreground uppercase">
                Art Collective{" "}
                <span className="text-kid-blue">({dbPlayers.length})</span>
              </h2>
              {dbRoom.host_id === userId && (
                <button
                  onClick={handleStartGame}
                  disabled={dbPlayers.length < 2}
                  className="px-8 py-4 bg-nexus-cyan text-black font-black uppercase tracking-widest rounded-full shadow-[0_0_20px_rgba(34,211,238,0.5)] hover:scale-105 transition-all disabled:opacity-50"
                >
                  Launch Session
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {sortedPlayers.map((p) => (
                <div
                  key={p.user_id}
                  className="p-6 bg-muted border-4 border-border rounded-3xl text-center shadow-sm"
                >
                  <div className="text-sm font-black text-foreground uppercase">
                    {p.username}
                  </div>
                  {p.user_id === userId && (
                    <div className="text-[10px] text-kid-blue font-bold uppercase mt-1">
                      (You)
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-8 border-t border-border flex justify-between items-center">
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-[0.3em]">
                Code:{" "}
                <span className="text-foreground ml-2">{dbRoom.code}</span>
              </div>
              <button
                onClick={() => window.location.reload()}
                className="text-red-500 font-black text-[10px] uppercase tracking-widest"
              >
                Disconnect
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === "SEARCHING")
    return (
      <div className="text-center p-40 animate-pulse font-black italic text-5xl opacity-50 tracking-tighter">
        ESTABLISHING NEURAL LINK...
      </div>
    );

  return (
    <div className="flex flex-col gap-3 py-4 px-4 sm:px-8 max-w-full mx-auto w-full h-dvh max-h-dvh bg-background text-foreground relative overflow-hidden">
      <AnimatePresence>
        {showLandscapeWarning && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
          >
            <div className="bg-card border-4 border-kid-blue rounded-[2rem] p-8 max-w-sm w-full text-center shadow-2xl space-y-6">
              <div className="text-6xl animate-bounce">📱</div>
              <div className="space-y-2">
                <h3 className="text-2xl font-black italic text-foreground uppercase tracking-tight">
                  Rotate Device!
                </h3>
                <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">
                  For the best art experience, please switch to Landscape Mode.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowLandscapeWarning(false);
                  sessionStorage.setItem("rotateWarningShown", "true");
                }}
                className="w-full py-4 bg-kid-blue hover:bg-kid-blue/80 rounded-xl text-white font-black uppercase tracking-[0.2em] transition-all"
              >
                Got it
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Horizontal Score HUD - Expanded for wide screens */}
      <div className="w-full flex items-center justify-between bg-card p-3 md:p-5 rounded-2xl border-4 border-border shadow-xl shrink-0">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-black text-kid-blue uppercase tracking-widest italic">
              Time Left
            </span>
            <div
              className={`text-lg font-black ${timeLeft < 10 ? "text-kid-red animate-pulse" : "text-foreground"}`}
            >
              0:{timeLeft.toString().padStart(2, "0")}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-black text-kid-purple uppercase tracking-widest italic">
            Round
          </span>
          <div className="text-lg font-black text-foreground">
            {dbRoom?.state?.round || 0}
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 w-full flex-1">
        {/* Sidebar: Players & Guesses - High density */}
        <div className="w-full lg:w-80 flex flex-col gap-4 min-h-0">
          <div className="bg-card p-4 md:p-6 rounded-[2rem] md:rounded-[2.5rem] border-4 border-border flex flex-col gap-2 md:gap-4 shadow-xl shrink-0">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-black italic text-foreground uppercase tracking-tighter">
                Squad
              </h2>
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-[0.3em]">
                {dbPlayers.length} Linked
              </span>
            </div>
            <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0 scrollbar-hide">
              {sortedPlayers.map((p) => (
                <div
                  key={p.user_id}
                  className={`px-5 py-3 rounded-2xl flex items-center justify-between border-4 transition-all ${p.user_id === dbRoom?.state?.currentDrawerId ? "bg-kid-blue border-kid-blue text-black shadow-lg scale-[1.02]" : "bg-muted border-border text-foreground"}`}
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-black uppercase tracking-tight">
                      {p.username}
                    </span>
                    {p.user_id === userId && (
                      <span className="text-[8px] font-bold opacity-60">
                        (YOU)
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-xl font-black italic ${p.user_id === dbRoom?.state?.currentDrawerId ? "text-black" : "text-kid-purple"}`}
                  >
                    {dbRoom?.state?.scores?.[p.user_id] || 0}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 bg-card p-4 md:p-6 rounded-[2rem] md:rounded-[2.5rem] border-4 border-border flex flex-col gap-2 md:gap-4 overflow-hidden shadow-xl min-h-0">
            <h2 className="text-2xl font-black italic text-muted-foreground uppercase tracking-tighter">
              Radio Chatter
            </h2>
            <div className="flex-1 overflow-y-auto space-y-4 pr-3 scrollbar-hide">
              {guesses.map((g, i) => (
                <motion.div
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  key={i}
                  className={`p-5 rounded-3xl border-2 transition-all ${g.correct ? "bg-green-500/20 border-green-500 text-green-700 dark:text-green-400 shadow-[0_0_20px_rgba(34,197,94,0.2)]" : "bg-muted border-border text-muted-foreground"}`}
                >
                  <span className="text-[10px] font-black uppercase opacity-60 block mb-2 tracking-widest">
                    {g.username}
                  </span>
                  <span className="text-lg font-bold tracking-tight">
                    {g.correct ? "ACQUIRED THE TARGET!" : g.text}
                  </span>
                </motion.div>
              ))}
            </div>
            {!isDrawer && (
              <form
                onSubmit={handleGuess}
                className="mt-4 hidden lg:flex gap-3"
              >
                <input
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value)}
                  placeholder="TYPE GUESS..."
                  className="flex-1 bg-card border-4 border-border rounded-2xl px-8 py-5 text-lg font-black uppercase tracking-widest focus:outline-none focus:border-kid-blue transition-all placeholder:text-muted-foreground/30"
                />
                <button
                  type="submit"
                  className="px-8 bg-nexus-cyan rounded-2xl text-black font-black text-2xl hover:scale-105 transition-transform"
                >
                  🚀
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Main: Canvas - Maximized Space */}
        <div className="flex-2 bg-muted p-4 md:p-6 rounded-[2rem] md:rounded-[2.5rem] border-4 border-border flex flex-col gap-4 items-center justify-center relative shadow-xl overflow-hidden min-h-0">
          {/* CENTERED HEADER */}
          <div className="flex flex-col w-full relative mb-4">
            {/* Top Row: Timer & End Session (Mobile) / Absolute Sides (Desktop) */}
            <div className="flex justify-between items-center w-full mb-4 lg:mb-0 lg:static min-h-[40px] lg:min-h-0 pointer-events-none lg:pointer-events-auto">
              {/* TIMER (Left) */}
              <div className="pointer-events-auto">
                {dbRoom?.state?.currentDrawerId && (
                  <div className="lg:absolute lg:left-0 px-6 py-3 bg-card backdrop-blur-xl rounded-[1.5rem] border-4 border-border flex items-center gap-3 shadow-sm z-20">
                    <span className="text-[10px] font-black text-kid-blue uppercase tracking-widest italic">
                      TIME
                    </span>
                    <span
                      className={`text-2xl font-black tabular-nums transition-colors ${timeLeft < 10 ? "text-kid-red" : "text-foreground"}`}
                    >
                      {timeLeft}
                    </span>
                  </div>
                )}
              </div>

              {/* END BUTTON (Right) */}
              <div className="pointer-events-auto">
                {dbRoom?.host_id === userId && (
                  <button
                    onClick={() => updateRoomStatus("FINISHED")}
                    className="lg:absolute lg:right-0 text-red-500/40 hover:text-red-500 font-black text-[12px] uppercase tracking-[0.3em] border-2 border-red-500/10 hover:border-red-500/40 px-6 py-3 rounded-full transition-all z-20 bg-nexus-dark/50 backdrop-blur-sm"
                  >
                    End Session
                  </button>
                )}
              </div>
            </div>

            {/* Bottom Row: Game State / Word (Center) */}
            <div className="flex justify-center w-full">
              {!dbRoom?.state?.currentDrawerId ? (
                <button
                  onClick={handleStartGame}
                  disabled={dbPlayers.length < 2}
                  className="px-12 py-5 bg-nexus-blue text-white font-black italic rounded-[2rem] text-xl uppercase tracking-[0.3em] shadow-3xl hover:scale-105 active:scale-95 transition-all disabled:opacity-30 disabled:hover:scale-100"
                >
                  {dbPlayers.length < 2
                    ? "Waiting for Entrants"
                    : "Initialize Logic"}
                </button>
              ) : (
                <div className="flex flex-col items-center">
                  <h2 className="text-4xl sm:text-7xl font-black italic text-foreground uppercase tracking-tighter drop-shadow-sm text-center">
                    {isDrawer ? currentWord : "??????"}
                  </h2>
                </div>
              )}
            </div>
          </div>

          <div className="w-full max-w-[1400px] h-full flex-1">
            <DrawingCanvas
              isDrawer={isDrawer}
              onDraw={handleDraw}
              onUndo={(snapshot) =>
                updateRoomState({
                  undoTrigger: (undoTrigger || 0) + 1,
                  canvasSnapshot: snapshot,
                })
              }
              onRedo={(snapshot) =>
                updateRoomState({
                  redoTrigger: (redoTrigger || 0) + 1,
                  canvasSnapshot: snapshot,
                })
              }
              onClear={(snapshot) =>
                updateRoomState({
                  clearTrigger: Date.now(),
                  canvasSnapshot: snapshot,
                })
              }
              remotePath={lastPath}
              clearTrigger={clearTrigger}
              undoTrigger={undoTrigger}
              redoTrigger={redoTrigger}
              remoteSnapshot={canvasSnapshot}
            />
          </div>

          {/* Mobile Guess Input - Below Canvas */}
          {!isDrawer && (
            <form
              onSubmit={handleGuess}
              className="mt-4 flex lg:hidden gap-3 w-full"
            >
              <input
                value={guessInput}
                onChange={(e) => setGuessInput(e.target.value)}
                placeholder="TYPE GUESS..."
                className="flex-1 bg-card border-4 border-border rounded-2xl px-8 py-5 text-lg font-black uppercase tracking-widest focus:outline-none focus:border-kid-blue transition-all placeholder:text-muted-foreground/30"
              />
              <button
                type="submit"
                className="px-8 bg-nexus-cyan rounded-2xl text-black font-black text-2xl hover:scale-105 transition-transform"
              >
                🚀
              </button>
            </form>
          )}
        </div>
      </div>

      <AnimatePresence>
        {phase === "RESULT" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/95 backdrop-blur-3xl z-50 flex items-center justify-center p-4 sm:p-8"
          >
            <div className="text-center space-y-8 sm:space-y-16 max-w-5xl w-full">
              <div className="space-y-4 sm:space-y-6">
                <h2 className="text-4xl sm:text-7xl lg:text-[10rem] font-black italic text-green-500 tracking-tighter leading-none">
                  MISSION SUCCESS
                </h2>
                <p className="text-xs sm:text-3xl font-bold text-gray-500 uppercase tracking-[0.4em]">
                  Neural Reconstruction Verified
                </p>
              </div>

              <div className="bg-card border-4 border-border rounded-[2.5rem] sm:rounded-[4rem] p-8 sm:p-16 space-y-4 sm:space-y-8 shadow-xl mx-4 sm:mx-0">
                <p className="text-gray-400 text-sm sm:text-xl font-bold uppercase tracking-widest">
                  Target Concept Was
                </p>
                <div className="text-4xl sm:text-7xl lg:text-9xl font-black text-kid-blue italic uppercase tracking-widest underline decoration-foreground underline-offset-8 sm:underline-offset-20 wrap-break-word">
                  {currentWord || "UNKNOWN"}
                </div>
              </div>

              <div className="pt-6 sm:pt-12">
                <button
                  onClick={() => {
                    setInternalSearching(false);
                    updateRoomStatus("LOBBY");
                  }}
                  className="w-full sm:w-auto px-12 sm:px-24 py-5 sm:py-8 bg-white text-black font-black italic rounded-2xl sm:rounded-3xl text-xl sm:text-3xl uppercase tracking-widest hover:scale-110 active:scale-95 transition-transform shadow-5xl"
                >
                  Nexus Hub
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {phase === "INTERMISSION" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/98 backdrop-blur-3xl z-50 flex items-center justify-center p-4 sm:p-8"
          >
            <div className="max-w-5xl w-full text-center space-y-8 sm:space-y-16">
              <div className="space-y-4">
                <span className="text-kid-blue font-black uppercase tracking-[0.6em] text-sm sm:text-lg animate-pulse">
                  Signal Sync Complete
                </span>
                <h2 className="text-4xl sm:text-7xl lg:text-9xl font-black italic text-foreground uppercase tracking-tighter">
                  Target Acquired
                </h2>
              </div>

              <div className="bg-card border-4 border-border rounded-[2.5rem] sm:rounded-[4rem] p-10 sm:p-20 space-y-4 sm:space-y-8 shadow-xl mx-4 sm:mx-0">
                <p className="text-muted-foreground text-sm sm:text-xl font-bold uppercase tracking-widest">
                  The word was
                </p>
                <div className="text-4xl sm:text-7xl lg:text-9xl font-black text-kid-blue italic uppercase tracking-widest underline decoration-foreground underline-offset-8 sm:underline-offset-20 wrap-break-word">
                  {currentWord || "SECRET"}
                </div>
              </div>

              <div className="flex flex-col items-center gap-4 sm:gap-8">
                <p className="text-gray-500 font-black uppercase tracking-[0.4em] text-[10px] sm:text-sm">
                  Preparing next agent...
                </p>
                <div className="px-8 sm:px-12 py-4 sm:py-6 bg-card border-4 border-border rounded-2xl sm:rounded-3xl flex items-center gap-4 sm:gap-6 shadow-xl">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 bg-nexus-cyan rounded-full flex items-center justify-center text-black text-xl sm:text-2xl font-black shadow-[0_0_20px_rgba(34,211,238,0.5)]">
                    {dbPlayers.find(
                      (p) => p.user_id === dbRoom?.state?.nextDrawerId, // Use nextDrawerId
                    )?.username?.[0] || "?"}
                  </div>
                  <div className="text-left">
                    <span className="text-[8px] sm:text-xs font-black text-nexus-cyan uppercase block tracking-widest mb-1">
                      Next Transmitting Agent
                    </span>
                    <span className="text-xl sm:text-3xl font-black text-foreground uppercase italic tracking-tighter">
                      {dbPlayers.find(
                        (p) => p.user_id === dbRoom?.state?.nextDrawerId, // Use nextDrawerId
                      )?.username || "Analyzing..."}
                    </span>
                  </div>
                </div>
              </div>

              <div className="w-96 h-2 bg-muted rounded-full mx-auto overflow-hidden shadow-inner border border-border">
                <motion.div
                  initial={{ x: "-100%" }}
                  animate={{ x: "0%" }}
                  transition={{ duration: 5, ease: "linear" }}
                  className="w-full h-full bg-kid-blue shadow-[0_0_20px_rgba(107,203,255,0.6)]"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
