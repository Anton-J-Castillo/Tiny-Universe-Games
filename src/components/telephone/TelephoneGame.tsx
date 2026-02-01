"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import DrawingCanvas from "../draw-it/DrawingCanvas";
import { getPersistentGuestId } from "@/lib/multiplayer/identity";

type GamePhase =
  | "HUB"
  | "SEARCHING"
  | "LOBBY"
  | "CARDS"
  | "DRAW"
  | "GUESS"
  | "RESULT";

interface ChainStep {
  type: "WORD" | "DRAW" | "GUESS";
  content: string;
  author: string;
}

interface Chain {
  owner: string;
  steps: ChainStep[];
}

interface TelephoneRoomState extends Record<string, unknown> {
  chains: Record<string, Chain>;
  round: number;
  maxRounds: number;
}

const WORDS_LIST = [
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
];

function getRandomWords(count: number): string[] {
  return [...WORDS_LIST].sort(() => Math.random() - 0.5).slice(0, count);
}

export default function TelephoneGame() {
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
    updateRoomState,
    updateRoomStatus,
    setPlayerMetadata,
  } = useSupabaseGame<
    TelephoneRoomState,
    {
      ready: boolean;
      word?: string;
      cards?: string[];
      rerolled?: boolean;
      readyForRound?: number;
    },
    string
  >("telephone", userId, username);

  const [internalSearching, setInternalSearching] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [lastSavedPath, setLastSavedPath] = useState<string | null>(null);
  const [presentationIdx, setPresentationIdx] = useState(0);

  // Fallback for initial cards if metadata isn't ready
  const [initialCards] = useState(() => getRandomWords(3));

  // Derived
  const sortedPlayers = useMemo(() => {
    return [...dbPlayers].sort((a, b) => a.user_id.localeCompare(b.user_id));
  }, [dbPlayers]);

  const phase = useMemo<GamePhase>(() => {
    if (!dbRoom) return internalSearching ? "SEARCHING" : "HUB";
    if (dbRoom.status === "LOBBY") return "LOBBY";
    if (dbRoom.status === "PLAYING") {
      const me = dbPlayers.find((p) => p.user_id === userId);
      // Each player chooses a word first
      if (!me?.metadata?.word) return "CARDS";

      const round = dbRoom.state?.round ?? 0;
      // Alternating DRAW/GUESS starting with DRAW (Round 0)
      return round % 2 === 0 ? "DRAW" : "GUESS";
    }
    return "RESULT";
  }, [dbRoom, dbPlayers, userId, internalSearching]);

  const currentRound = dbRoom?.state?.round ?? 0;
  const isHost = dbRoom?.host_id === userId;

  const myChainIndex = useMemo(() => {
    const myIdx = sortedPlayers.findIndex((p) => p.user_id === userId);
    if (myIdx === -1) return 0;
    // Circular shift based on round
    return (myIdx + currentRound) % sortedPlayers.length;
  }, [sortedPlayers, userId, currentRound]);

  const activeChainOwner = useMemo(() => {
    return sortedPlayers[myChainIndex]?.username;
  }, [sortedPlayers, myChainIndex]);

  const prevStep = useMemo(() => {
    if (!activeChainOwner || currentRound === 0) return null;
    const chain = dbRoom?.state?.chains?.[activeChainOwner];
    return chain?.steps[currentRound - 1] || null;
  }, [dbRoom?.state?.chains, activeChainOwner, currentRound]);

  const handleStart = useCallback(async () => {
    if (!isHost) return;
    const initialChains: Record<string, Chain> = {};
    dbPlayers.forEach((p) => {
      initialChains[p.username] = { owner: p.username, steps: [] };
    });
    // ENFORCE SKETCHBOOK CYCLE: Set to 6 rounds for testing
    await updateRoomState({
      chains: initialChains,
      round: 0,
      maxRounds: 6,
    });
    await updateRoomStatus("PLAYING");
  }, [isHost, dbPlayers, updateRoomState, updateRoomStatus]);

  const handleSubmitStep = useCallback(async () => {
    if (!dbRoom || !activeChainOwner) return;

    const type = phase === "DRAW" ? "DRAW" : "GUESS";
    const content = phase === "DRAW" ? lastSavedPath : inputVal;

    if (!content) return;

    const newChains = { ...dbRoom.state.chains };
    const chain = { ...newChains[activeChainOwner] };
    chain.steps = [
      ...chain.steps,
      { type, content, author: username } as ChainStep,
    ];
    newChains[activeChainOwner] = chain;

    await updateRoomState({ chains: newChains });
    // Signal readiness for this round
    await setPlayerMetadata({ ready: true, readyForRound: currentRound });

    // Clear local inputs
    setInputVal("");
    setLastSavedPath(null);
  }, [
    dbRoom,
    activeChainOwner,
    phase,
    lastSavedPath,
    inputVal,
    username,
    updateRoomState,
    setPlayerMetadata,
    currentRound,
  ]);

  // Sync Readiness: When everyone is ready, Host advances the round.
  useEffect(() => {
    if (!isHost || phase === "HUB" || phase === "RESULT") return;

    // Check if every player has finished their current task for THIS specific round
    const allReady = dbPlayers.every(
      (p) => p.metadata?.ready && p.metadata?.readyForRound === currentRound,
    );

    if (allReady && dbPlayers.length >= 2) {
      const nextRound = currentRound + 1;

      if (nextRound >= (dbRoom?.state?.maxRounds || 6)) {
        updateRoomStatus("RESULT");
      } else {
        updateRoomState({ round: nextRound });
      }
    }
  }, [
    isHost,
    dbPlayers,
    currentRound,
    phase,
    dbRoom?.state?.maxRounds,
    updateRoomStatus,
    updateRoomState,
  ]);

  // State derivation to reset inputs on round change (Avoids useEffect setState warning)
  const [prevRound, setPrevRound] = useState(currentRound);

  // Sync Readiness: Reset local state when round changes
  useEffect(() => {
    if (currentRound !== prevRound) {
      setPrevRound(currentRound);
      setInputVal("");
      setLastSavedPath(null);
      const me = dbPlayers.find((p) => p.user_id === userId);
      if (me?.metadata?.ready) {
        setPlayerMetadata({ ready: false });
      }
    }
  }, [currentRound, prevRound, dbPlayers, userId, setPlayerMetadata]);

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-background min-h-[80vh]">
        <h1 className="text-7xl sm:text-9xl font-black italic tracking-tighter text-foreground uppercase text-center leading-none">
          TELESTRATIONS
        </h1>

        <div className="flex flex-col md:flex-row gap-8 w-full max-w-5xl px-4">
          <button
            onClick={() => {
              const code = Math.random()
                .toString(36)
                .substring(2, 7)
                .toUpperCase();
              joinOrCreateRoom(code);
            }}
            className="flex-1 group relative p-10 bg-card border-4 border-kid-orange rounded-[3rem] hover:scale-[1.02] transition-all text-left overflow-hidden shadow-xl"
          >
            <div className="absolute inset-0 bg-linear-to-br from-orange-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">
              <div className="text-4xl font-black italic text-orange-500 mb-2 text-center uppercase tracking-tighter">
                Create Party
              </div>
              <div className="text-xs font-bold text-gray-400 uppercase tracking-[0.3em] text-center">
                Host a laughter chain
              </div>
            </div>
          </button>

          <div className="flex-1 group relative p-10 bg-card border-4 border-kid-green rounded-[3rem] hover:scale-[1.02] transition-all text-left shadow-xl">
            <div className="text-4xl font-black italic text-green-500 mb-8 text-center uppercase tracking-tighter">
              Join Party
            </div>
            <div className="space-y-6">
              <input
                type="text"
                placeholder="ENTER CODE"
                maxLength={5}
                className="w-full bg-black/40 border-2 border-white/10 rounded-2xl px-6 py-5 text-center font-black tracking-[0.3em] text-white text-2xl placeholder:text-white/10 focus:outline-none focus:border-green-500/50 transition-all uppercase"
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
                className="w-full py-5 bg-green-600 hover:bg-green-500 rounded-2xl font-black uppercase tracking-widest text-sm transition-all shadow-xl"
              >
                INTERCEPT CHAIN
              </button>
            </div>
          </div>

          <button
            onClick={async () => {
              setInternalSearching(true);
              try {
                await findOrCreateMatch(8);
              } finally {
                setInternalSearching(false);
              }
            }}
            className="flex-1 group relative p-10 bg-card border-4 border-kid-blue rounded-[3rem] hover:scale-[1.02] transition-all text-left overflow-hidden shadow-xl"
          >
            <div className="text-4xl font-black italic text-nexus-blue mb-2 text-center uppercase tracking-tighter">
              Quick Play
            </div>
            <div className="text-xs font-bold text-gray-400 uppercase tracking-[0.3em] text-center">
              {onlineCount} Chains Active
            </div>
          </button>
        </div>
      </div>
    );
  }
  if (phase === "SEARCHING") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[85vh] gap-12 text-center p-12">
        <div className="w-32 h-32 border-8 border-kid-blue border-t-transparent rounded-full animate-spin shadow-[0_0_50px_rgba(37,99,235,0.2)]" />
        <h2 className="text-6xl font-black italic tracking-tighter animate-pulse uppercase text-foreground">
          {dbPlayers.length >= 2 ? "MATCH FOUND!" : "SEARCHING Multiverse..."}
        </h2>
        <button
          onClick={() => setInternalSearching(false)}
          className="text-gray-500 hover:text-white uppercase font-black tracking-widest text-sm z-10 underline underline-offset-8 decoration-white/20"
        >
          Cancel Search
        </button>
      </div>
    );
  }

  if (phase === "LOBBY") {
    return (
      <div className="flex flex-col items-center gap-12 py-24 px-8 max-w-6xl mx-auto bg-background text-foreground min-h-screen">
        <div className="text-center space-y-4">
          <span className="text-orange-500 font-black uppercase tracking-[0.5em] text-sm animate-pulse">
            Establishing Sequencer
          </span>
          <h2 className="text-7xl font-black italic uppercase text-foreground tracking-tighter">
            The Waiting Room
          </h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 w-full">
          {sortedPlayers.map((p) => (
            <div
              key={p.user_id}
              className="p-8 bg-card border-4 border-border rounded-[2.5rem] flex flex-col items-center gap-5 shadow-xl relative overflow-hidden group"
            >
              <div className="absolute inset-0 bg-linear-to-t from-orange-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="w-20 h-20 bg-orange-500 rounded-full flex items-center justify-center text-3xl font-black shadow-[0_0_30px_rgba(249,115,22,0.3)] relative z-10">
                {p.username[0]}
              </div>
              <span className="font-bold text-lg uppercase tracking-widest text-foreground relative z-10">
                {p.username}
              </span>
              {p.user_id === dbRoom?.host_id && (
                <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.2em]">
                  MISSION LEAD
                </span>
              )}
              {p.user_id === userId && p.user_id !== dbRoom?.host_id && (
                <span className="text-[10px] font-black text-nexus-cyan uppercase tracking-[0.2em]">
                  YOU
                </span>
              )}
            </div>
          ))}
        </div>

        {isHost && (
          <div className="pt-12 space-y-6 text-center">
            <button
              onClick={handleStart}
              disabled={dbPlayers.length < 2}
              className="px-20 py-8 bg-orange-500 text-black font-black italic rounded-3xl text-3xl uppercase tracking-[0.2em] shadow-5xl hover:scale-105 active:scale-95 transition-all disabled:opacity-30 disabled:scale-100"
            >
              Launch Protocol
            </button>
            <p className="text-gray-500 text-xs font-bold uppercase tracking-[0.4em] italic">
              {dbPlayers.length < 2
                ? "Minimum 2 Agents Required"
                : "Squad Synchronization Complete"}
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 py-4 px-8 max-w-full mx-auto w-full min-h-screen bg-background text-foreground">
      {/* HUD Bar - ULTRA WIDE READY */}
      <div className="w-full flex justify-between items-center bg-card p-6 rounded-[2rem] border-4 border-border shadow-xl sticky top-4 z-40">
        <div className="flex flex-col">
          <span className="text-[12px] font-black text-orange-500 uppercase tracking-[0.5em] mb-1">
            Transmission Phase
          </span>
          <h2 className="text-5xl font-black italic text-foreground uppercase tracking-tighter">
            {phase}
          </h2>
        </div>

        {phase !== "CARDS" && (
          <div className="text-center px-12 border-x border-white/10 mx-12 hidden lg:block">
            <div className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em] mb-2 px-6">
              Intercepting Data For
            </div>
            <div className="text-4xl font-black italic text-nexus-cyan uppercase tracking-wide px-10 py-2 bg-nexus-cyan/5 rounded-2xl border border-nexus-cyan/20">
              @{activeChainOwner}
            </div>
          </div>
        )}

        <div className="flex items-center gap-8 px-6 py-3 bg-white/5 rounded-2xl border border-white/5">
          <div className="text-right">
            <div className="text-[10px] font-black text-gray-500 uppercase tracking-[0.3em] mb-1">
              Sequence
            </div>
            <div className="text-4xl font-black italic text-foreground leading-none">
              {currentRound + 1}
              <span className="text-lg opacity-20 ml-2">
                / {dbRoom?.state?.maxRounds}
              </span>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* ENCRYPTING SIGNAL OVERLAY */}
        {dbPlayers.find((p) => p.user_id === userId)?.metadata?.ready ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-nexus-dark/95 backdrop-blur-3xl z-50 flex items-center justify-center p-8"
          >
            <div className="max-w-5xl w-full text-center space-y-16">
              <div className="space-y-4">
                <span className="text-nexus-cyan font-black uppercase tracking-[0.6em] text-lg animate-pulse">
                  Transmission Secure
                </span>
                <h2 className="text-9xl font-black italic text-white uppercase tracking-tighter leading-none">
                  Encrypting Signal
                </h2>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-[4rem] p-20 flex flex-col items-center gap-12 shadow-4xl">
                <div className="flex items-center gap-8">
                  <div className="w-20 h-20 border-8 border-nexus-cyan border-t-transparent rounded-full animate-spin shadow-[0_0_30px_rgba(34,211,238,0.4)]" />
                  <p className="text-gray-400 font-bold uppercase tracking-[0.3em] text-3xl">
                    Awaiting Squad Sync...
                  </p>
                </div>

                <div className="flex flex-wrap justify-center gap-4">
                  {sortedPlayers.map((p) => (
                    <div
                      key={p.user_id}
                      className={`px-8 py-4 rounded-2xl text-[12px] font-black uppercase tracking-[0.3em] border-2 transition-all duration-500 ${p.metadata?.ready || (phase === "CARDS" && p.metadata?.word) ? "bg-nexus-cyan border-nexus-cyan text-black shadow-[0_0_20px_rgba(34,211,238,0.5)] scale-110" : "bg-white/5 border-white/10 text-gray-500 opacity-40"}`}
                    >
                      {p.username}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-center gap-6">
                <p className="text-gray-500 font-black uppercase tracking-[0.5em] text-xs">
                  Preparing next decryption block
                </p>
                <div className="w-120 h-2 bg-white/5 rounded-full overflow-hidden shadow-inner">
                  <motion.div
                    initial={{ x: "-100%" }}
                    animate={{ x: "0%" }}
                    transition={{
                      duration: 3,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                    className="w-full h-full bg-nexus-cyan shadow-[0_0_20px_rgba(34,211,238,0.6)]"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={phase}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full flex-1 flex flex-col items-center justify-center gap-12"
          >
            {/* CARDS PHASE: Concept Selection */}
            {phase === "CARDS" && (
              <div className="w-full max-w-6xl space-y-16 text-center py-12">
                <div className="space-y-4">
                  <h3 className="text-8xl font-black italic text-white uppercase tracking-tighter leading-tight drop-shadow-2xl">
                    CHOOSE YOUR CONCEPT
                  </h3>
                  <p className="text-gray-500 font-bold uppercase tracking-[0.5em] text-lg">
                    Select a unique seed word to start your chain
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-12 max-w-4xl mx-auto">
                  {(
                    dbPlayers.find((p) => p.user_id === userId)?.metadata
                      ?.cards || initialCards
                  ).map((word: string) => (
                    <button
                      key={word}
                      onClick={() => setPlayerMetadata({ word, ready: false })}
                      className="group relative aspect-2/3 bg-card border-4 border-border rounded-[2rem] hover:bg-nexus-cyan hover:border-nexus-cyan transition-all overflow-hidden shadow-2xl flex items-center justify-center p-8 hover:scale-105"
                    >
                      <div className="absolute top-4 left-4 text-xs font-black opacity-20 group-hover:text-black transition-colors uppercase">
                        Subject
                      </div>
                      <span className="relative z-10 text-3xl font-black italic text-foreground uppercase group-hover:text-black tracking-tighter transition-colors text-center leading-tight">
                        {word}
                      </span>
                      <div className="absolute inset-0 bg-linear-to-br from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      <div className="absolute bottom-4 right-4 text-xs font-black opacity-20 group-hover:text-black transition-colors uppercase italic">
                        Nexus
                      </div>
                    </button>
                  ))}
                </div>

                {!dbPlayers.find((p) => p.user_id === userId)?.metadata
                  ?.rerolled && (
                  <button
                    onClick={() =>
                      setPlayerMetadata({
                        cards: getRandomWords(3),
                        rerolled: true,
                      })
                    }
                    className="mt-12 px-12 py-5 bg-white/5 border-2 border-white/10 rounded-2xl text-xs font-black uppercase tracking-[0.4em] hover:bg-white/10 hover:text-white text-gray-500 transition-all"
                  >
                    🔄 Reroll Concepts
                  </button>
                )}
              </div>
            )}

            {/* DRAW PHASE: Visual Encoding */}
            {phase === "DRAW" && (
              <div className="w-full h-full flex-1 flex flex-col items-center gap-6 max-w-[1500px] px-4">
                <div className="px-16 py-6 bg-nexus-cyan/10 border-2 border-nexus-cyan/40 rounded-[2.5rem] shadow-4xl relative overflow-hidden">
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] font-black text-nexus-cyan uppercase tracking-[0.6em] block text-center mb-2">
                      {currentRound === 0
                        ? "Initial Subject"
                        : "Deciphered Message"}
                    </span>
                    <h3 className="text-5xl sm:text-7xl font-black italic text-foreground uppercase text-center tracking-tighter drop-shadow-xl">
                      &quot;
                      {currentRound === 0
                        ? dbPlayers.find((p) => p.user_id === userId)?.metadata
                            ?.word
                        : (prevStep?.content as string)}
                      &quot;
                    </h3>
                  </div>
                </div>

                <div className="w-full flex-1 min-h-[500px] bg-card rounded-[3rem] border-4 border-border p-6 shadow-2xl relative overflow-hidden">
                  <DrawingCanvas
                    isDrawer={true}
                    onSnapshot={setLastSavedPath}
                  />
                </div>
              </div>
            )}

            {/* GUESS PHASE: Signal Decryption */}
            {phase === "GUESS" && (
              <div className="w-full flex-1 flex flex-col lg:flex-row items-center gap-12 max-w-[1800px] px-8 py-2">
                <div className="w-full lg:flex-1 h-full min-h-[400px] order-1 lg:order-1">
                  <div className="w-full h-full rounded-[2.5rem] overflow-hidden border-8 border-white/10 shadow-5xl bg-white relative">
                    {/* Display the SNAPSHOT image instead of replaying vectors */}
                    <img
                      src={prevStep?.content as string}
                      alt="Drawing to guess"
                      className="w-full h-full object-contain bg-white"
                    />
                    <div className="absolute inset-0 bg-nexus-dark/5 pointer-events-none" />
                  </div>
                </div>

                <div className="w-full lg:w-[600px] space-y-12 text-center order-2 lg:order-2">
                  <div className="space-y-4">
                    <span className="text-orange-500 font-black uppercase tracking-[0.6em] text-sm">
                      Intercepted Visual
                    </span>
                    <h3 className="text-7xl font-black italic text-foreground uppercase tracking-tighter leading-none">
                      DECRYPT IMAGE
                    </h3>
                    <p className="text-gray-500 font-bold uppercase tracking-[0.3em]">
                      Translate signal back to concepts
                    </p>
                  </div>

                  <div className="relative">
                    <input
                      value={inputVal}
                      onChange={(e) => setInputVal(e.target.value)}
                      placeholder="TYPE CONCEPT..."
                      className="w-full bg-muted border-4 border-border p-12 rounded-[3.5rem] text-4xl font-black uppercase text-center focus:outline-none focus:border-orange-500 shadow-4xl tracking-widest placeholder:text-muted-foreground/30 text-foreground"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SUBMISSION TRIGGER */}
            {phase !== "CARDS" && (
              <div className="py-8">
                <button
                  disabled={
                    (!inputVal && phase !== "DRAW") ||
                    (phase === "DRAW" && !lastSavedPath)
                  }
                  onClick={handleSubmitStep}
                  className="group relative px-24 py-10 bg-white text-black font-black italic rounded-[2.5rem] text-4xl uppercase tracking-[0.2em] shadow-6xl hover:scale-105 active:scale-95 transition-all disabled:opacity-20 disabled:scale-100 disabled:cursor-not-allowed"
                >
                  <span className="relative z-10 transition-colors group-hover:text-orange-600">
                    Transmit Signal
                  </span>
                  <div className="absolute inset-0 bg-orange-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              </div>
            )}
            {phase === "RESULT" && (
              <div className="w-full max-w-6xl space-y-12 py-12">
                <div className="text-center space-y-4">
                  <h2 className="text-6xl font-black italic text-foreground uppercase tracking-tighter">
                    MISSION DEBRIEF
                  </h2>
                  <p className="text-muted-foreground font-bold uppercase tracking-[0.3em]">
                    Reviewing Communication integrity
                  </p>
                </div>

                {/* PRESENTATION CAROUSEL */}
                {dbRoom?.state?.chains &&
                  Object.keys(dbRoom.state.chains).length > 0 && (
                    <div className="bg-card border-4 border-border rounded-[3rem] p-12 shadow-xl relative min-h-[600px] flex flex-col items-center">
                      {/* NAVIGATION */}
                      <div className="absolute top-8 right-8 flex gap-4">
                        <button
                          onClick={() =>
                            setPresentationIdx((prev) => Math.max(0, prev - 1))
                          }
                          disabled={presentationIdx === 0}
                          className="p-4 bg-muted hover:bg-black/10 rounded-xl disabled:opacity-20 transition-all font-black"
                        >
                          ◀ PREV LOG
                        </button>
                        <button
                          onClick={() =>
                            setPresentationIdx((prev) =>
                              Math.min(
                                Object.keys(dbRoom.state.chains).length - 1,
                                prev + 1,
                              ),
                            )
                          }
                          disabled={
                            presentationIdx ===
                            Object.keys(dbRoom.state.chains).length - 1
                          }
                          className="p-4 bg-nexus-cyan hover:bg-cyan-400 text-black rounded-xl disabled:opacity-20 transition-all font-black"
                        >
                          NEXT LOG ▶
                        </button>
                      </div>

                      {/* CONTENT */}
                      <div className="w-full flex flex-col items-center gap-8 mt-12">
                        <div className="text-center">
                          <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.5em]">
                            Originating Agent
                          </span>
                          <h3 className="text-4xl font-black text-foreground uppercase tracking-widest mt-2">
                            {
                              Object.values(dbRoom.state.chains)[
                                presentationIdx
                              ]?.owner
                            }
                          </h3>
                        </div>

                        <div className="flex gap-4 overflow-x-auto w-full p-4 snap-x">
                          {/* ORIGINAL WORD */}
                          <div className="snap-center shrink-0 w-[300px] h-[400px] bg-muted/50 border-2 border-border rounded-[2rem] flex flex-col items-center justify-center p-8 relative">
                            <span className="absolute top-4 left-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                              Start
                            </span>
                            <span className="text-3xl font-black text-center text-foreground italic uppercase">
                              {dbPlayers.find(
                                (p) =>
                                  p.username ===
                                  Object.values(dbRoom.state.chains)[
                                    presentationIdx
                                  ]?.owner,
                              )?.metadata?.word || "Unknown"}
                            </span>
                          </div>

                          {/* CHAIN STEPS */}
                          {Object.values(dbRoom.state.chains)[
                            presentationIdx
                          ]?.steps.map((step, i) => (
                            <div
                              key={i}
                              className="snap-center shrink-0 w-[400px] h-[400px] bg-white border-4 border-border rounded-[2rem] overflow-hidden flex flex-col items-center justify-center relative shadow-sm"
                            >
                              <div className="absolute top-0 inset-x-0 p-4 flex justify-between bg-black/5 backdrop-blur-sm z-10">
                                <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                  Step {i + 1}
                                </span>
                                <span className="text-[10px] font-black text-nxus-cyan uppercase tracking-widest">
                                  {step.author}
                                </span>
                              </div>

                              {step.type === "DRAW" ? (
                                <img
                                  src={step.content as string}
                                  alt="Drawing"
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <div className="p-8 text-center">
                                  <span className="text-3xl font-black text-black italic uppercase tracking-tight">
                                    &quot;{step.content}&quot;
                                  </span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                <div className="flex justify-center pt-8">
                  <button
                    onClick={() => {
                      updateRoomStatus("LOBBY");
                      setPlayerMetadata({
                        ready: false,
                        word: undefined,
                        cards: undefined,
                        rerolled: false,
                      });
                    }}
                    className="px-16 py-6 bg-white border-2 border-border rounded-3xl text-black font-black uppercase tracking-[0.2em] hover:scale-105 transition-all shadow-xl"
                  >
                    Return to HQ
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
