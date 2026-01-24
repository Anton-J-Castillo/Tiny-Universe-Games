"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import DrawingCanvas, { DrawPath } from "../draw-it/DrawingCanvas";

type GamePhase = "HUB" | "LOBBY" | "WRITE" | "DRAW" | "GUESS" | "RESULT";

interface ChainStep {
  type: "WORD" | "DRAW" | "GUESS";
  content: string | DrawPath;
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

import { getPersistentGuestId } from "@/lib/multiplayer/identity";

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
  } = useSupabaseGame<TelephoneRoomState, { ready: boolean }>(
    "telephone",
    userId,
    username,
  );

  const [inputVal, setInputVal] = useState("");
  const [lastSavedPath, setLastSavedPath] = useState<DrawPath | null>(null);

  // Derived
  const phase = useMemo<GamePhase>(() => {
    if (!dbRoom) return "HUB";
    if (dbRoom.status === "LOBBY") return "LOBBY";
    if (dbRoom.status === "PLAYING") {
      const round = dbRoom.state?.round || 0;
      if (round === 0) return "WRITE";
      return round % 2 === 1 ? "DRAW" : "GUESS";
    }
    return "RESULT";
  }, [dbRoom]);

  const currentRound = dbRoom?.state?.round ?? 0;
  const isHost = dbRoom?.host_id === userId;

  // Calculate whose chain you are working on
  const myChainIndex = useMemo(() => {
    const sortedPlayers = [...dbPlayers].sort((a, b) =>
      a.user_id.localeCompare(b.user_id),
    );
    const myIdx = sortedPlayers.findIndex((p) => p.user_id === userId);
    return (myIdx + currentRound) % sortedPlayers.length;
  }, [dbPlayers, userId, currentRound]);

  const activeChainOwner = useMemo(() => {
    const sortedPlayers = [...dbPlayers].sort((a, b) =>
      a.user_id.localeCompare(b.user_id),
    );
    return sortedPlayers[myChainIndex]?.username;
  }, [dbPlayers, myChainIndex]);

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
    await updateRoomState({
      chains: initialChains,
      round: 0,
      maxRounds: dbPlayers.length,
    });
    await updateRoomStatus("PLAYING");
  }, [isHost, dbPlayers, updateRoomState, updateRoomStatus]);

  const handleSubmitStep = useCallback(async () => {
    if (!dbRoom || !activeChainOwner) return;

    const type =
      phase === "WRITE" ? "WORD" : phase === "DRAW" ? "DRAW" : "GUESS";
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
    setPlayerMetadata({ ready: true });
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
  ]);

  // Round Advance Logic (Sync)
  useEffect(() => {
    if (!isHost || phase === "HUB" || phase === "RESULT") return;
    const allReady = dbPlayers.every((p) => p.metadata?.ready);
    if (allReady && dbPlayers.length > 0) {
      const nextRound = currentRound + 1;
      if (nextRound >= (dbRoom?.state?.maxRounds || 99)) {
        updateRoomStatus("FINISHED");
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
    updateRoomState,
    updateRoomStatus,
  ]);

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-nexus-dark min-h-[80vh]">
        <h1 className="text-8xl font-black italic tracking-tighter bg-linear-to-r from-yellow-400 to-orange-600 bg-clip-text text-transparent uppercase text-center">
          TELEPHONE
        </h1>

        <div className="flex flex-col md:flex-row gap-8 w-full max-w-4xl px-4">
          {/* Create Room */}
          <button
            onClick={() => {
              const code = Math.random()
                .toString(36)
                .substring(2, 7)
                .toUpperCase();
              joinOrCreateRoom(code);
            }}
            className="flex-1 group relative p-8 bg-white/5 border border-white/10 rounded-[2rem] hover:bg-white/10 hover:border-orange-500/50 transition-all text-left overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-br from-orange-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">
              <div className="text-3xl font-black italic text-orange-500 mb-2 text-center uppercase">
                Create Party
              </div>
              <div className="text-xs font-bold text-gray-400 uppercase tracking-widest text-center">
                Host a laughter chain
              </div>
            </div>
          </button>

          {/* Join by Code */}
          <div className="flex-1 group relative p-8 bg-white/5 border border-white/10 rounded-[2rem] hover:bg-white/10 transition-all text-left">
            <div className="text-3xl font-black italic text-green-500 mb-6 text-center uppercase">
              Join Party
            </div>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="ENTER CODE"
                maxLength={5}
                className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-center font-black tracking-[0.2em] text-white placeholder:text-white/20 focus:outline-hidden focus:border-green-500/50 transition-colors uppercase"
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

          {/* Quick Play */}
          <button
            onClick={() => findOrCreateMatch()}
            className="flex-1 group relative p-8 bg-yellow-600/10 border border-yellow-500/20 rounded-[2rem] hover:bg-yellow-600/20 hover:border-yellow-500/50 transition-all text-left overflow-hidden"
          >
            <div className="text-3xl font-black italic text-yellow-500 mb-2 text-center uppercase">
              Quick Match
            </div>
            <div className="text-xs font-bold text-gray-400 uppercase tracking-widest text-center">
              {onlineCount} Chains Active
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (phase === "LOBBY") {
    return (
      <div className="flex flex-col items-center gap-12 py-20 px-8 max-w-4xl mx-auto">
        <h2 className="text-5xl font-black italic uppercase text-white/40">
          The Waiting Room
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 w-full">
          {dbPlayers.map((p) => (
            <div
              key={p.user_id}
              className="p-6 bg-white/5 border border-white/10 rounded-3xl flex flex-col items-center gap-3"
            >
              <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center font-black">
                {p.username[0]}
              </div>
              <span className="font-bold text-sm uppercase tracking-widest">
                {p.username}
              </span>
            </div>
          ))}
        </div>
        {isHost && (
          <button
            onClick={handleStart}
            disabled={dbPlayers.length < 2}
            className="px-12 py-5 bg-orange-500 text-black font-black italic rounded-2xl text-xl uppercase tracking-widest hover:scale-105 transition-transform disabled:opacity-30 disabled:hover:scale-100"
          >
            {dbPlayers.length < 2 ? "Awaiting Party" : "Begin Transmission"}
          </button>
        )}
        <p className="text-gray-500 text-xs font-bold uppercase tracking-widest italic">
          {dbPlayers.length < 2
            ? "Waiting for at least 2 players..."
            : "Ready to start!"}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-12 py-12 px-8 max-w-[1700px] mx-auto w-full min-h-screen">
      <div className="w-full flex justify-between items-center bg-white/5 p-6 rounded-3xl border border-white/10 backdrop-blur-xl">
        <div className="flex flex-col">
          <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.2em]">
            Transmission Phase
          </span>
          <h2 className="text-3xl font-black italic text-white uppercase">
            {phase}
          </h2>
        </div>
        <div className="text-center">
          <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
            Working on
          </div>
          <div className="text-xl font-black italic text-nexus-cyan uppercase">
            @{activeChainOwner}&apos;s Story
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
              Round
            </div>
            <div className="font-black italic text-white">
              {currentRound + 1}/{dbRoom?.state?.maxRounds}
            </div>
          </div>
        </div>
      </div>

      <div className="w-full flex-1 flex flex-col items-center justify-center gap-8">
        {phase === "WRITE" && (
          <div className="w-full max-w-2xl space-y-8 text-center">
            <h3 className="text-4xl font-black italic text-white/50 uppercase tracking-tighter">
              What&apos;s the starting word?
            </h3>
            <input
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="E.G. NEON DRAGON..."
              className="w-full bg-white/5 border-2 border-white/10 p-10 rounded-[2.5rem] text-4xl font-black uppercase text-center focus:outline-none focus:border-orange-500 transition-colors shadow-2xl"
            />
          </div>
        )}

        {phase === "DRAW" && (
          <div className="w-full flex flex-col items-center gap-6">
            <div className="px-10 py-5 bg-orange-500/10 border border-orange-500/30 rounded-2xl">
              <span className="text-[10px] font-black text-orange-500 uppercase tracking-widest block text-center mb-1">
                Incoming Description
              </span>
              <h3 className="text-3xl font-black italic text-white uppercase text-center tracking-tighter">
                &quot;{prevStep?.content as string}&quot;
              </h3>
            </div>
            <div className="w-full max-w-4xl rounded-[3rem] border-8 border-white/5 shadow-4xl">
              <DrawingCanvas isDrawer={true} onDraw={setLastSavedPath} />
            </div>
          </div>
        )}

        {phase === "GUESS" && (
          <div className="w-full flex flex-col items-center gap-6">
            <div className="w-full max-w-4xl aspect-4/3 rounded-[3rem] overflow-hidden border-8 border-white/5 shadow-2xl scale-75 opacity-50">
              <DrawingCanvas
                isDrawer={false}
                remotePath={prevStep?.content as DrawPath}
              />
            </div>
            <div className="w-full max-w-2xl space-y-4 text-center">
              <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                Intercepted Visual
              </span>
              <h3 className="text-4xl font-black italic text-white uppercase tracking-tighter">
                What do you see?
              </h3>
              <input
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder="TYPE YOUR GUESS..."
                className="w-full bg-white/5 border-2 border-white/10 p-8 rounded-[2.5rem] text-3xl font-black uppercase text-center focus:outline-none focus:border-orange-500 shadow-2xl"
              />
            </div>
          </div>
        )}

        <button
          disabled={
            (!inputVal && phase !== "DRAW") ||
            (phase === "DRAW" && !lastSavedPath)
          }
          onClick={handleSubmitStep}
          className="mt-8 px-16 py-6 bg-white text-black font-black italic rounded-2xl text-2xl uppercase tracking-widest hover:scale-105 disabled:opacity-30 disabled:scale-100 transition-all shadow-3xl"
        >
          Transmit Signal
        </button>
      </div>
    </div>
  );
}
