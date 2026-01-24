"use client";

import React, { useState, useMemo } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import CharacterSelection from "./CharacterSelection";
import CombatSystem from "./CombatSystem";
import { motion } from "framer-motion";
import { GradeLevel } from "./MathProblemGenerator";

export type Character = "Warrior" | "Archer";

export interface GameState {
  grade: GradeLevel;
  character: Character;
  opponentCharacter: Character;
  isGameOver: boolean;
  winner: "Player" | "Opponent" | null;
}

interface MathArenaRoomState extends Record<string, unknown> {
  round: number;
  hostReady: boolean;
  guestReady: boolean;
  hostCharacter?: Character;
  guestCharacter?: Character;
  grade?: GradeLevel;
}

import { getPersistentGuestId } from "@/lib/multiplayer/identity";

export default function MathArenaGame() {
  const { user } = useAuth();
  const [userId] = useState(() => user?.id || getPersistentGuestId());
  const username = useMemo(() => {
    return (
      user?.user_metadata?.username ||
      user?.email?.split("@")[0] ||
      `Guest ${userId.split("-").pop()?.substring(0, 4).toUpperCase()}`
    );
  }, [user, userId]);

  const [phase, setPhase] = useState<
    "HUB" | "DIFFICULTY" | "CHARACTER" | "PLAYING" | "RESULT"
  >("HUB");
  const [grade, setGrade] = useState<GradeLevel>("1");
  const [character, setCharacter] = useState<Character>("Warrior");
  const [isOnline, setIsOnline] = useState(false);

  const {
    room: dbRoom,
    onlineCount,
    findOrCreateMatch,
    updateRoomState,
    leaveRoom,
  } = useSupabaseGame<MathArenaRoomState, Record<string, unknown>>(
    "matharena",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);

  // Sync state from DB
  const gameState = useMemo<GameState>(() => {
    const isHost = dbRoom?.host_id === userId;

    return {
      grade: dbRoom?.state?.grade || grade,
      character: character,
      opponentCharacter:
        (isHost
          ? dbRoom?.state?.guestCharacter
          : dbRoom?.state?.hostCharacter) || "Warrior",
      isGameOver: dbRoom?.status === "FINISHED",
      winner: null,
    };
  }, [dbRoom, userId, grade, character]);

  const handleStartOnline = async () => {
    setIsOnline(true);
    setInternalSearching(true);
    await findOrCreateMatch();
    setInternalSearching(false);
  };

  const handleSelectCharacter = async (char: Character) => {
    setCharacter(char);
    if (isOnline && dbRoom) {
      const isHost = dbRoom.host_id === userId;
      await updateRoomState({
        [isHost ? "hostCharacter" : "guestCharacter"]: char,
        [isHost ? "hostReady" : "guestReady"]: true,
        grade: grade,
      });
    }
    setPhase("PLAYING");
  };

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-12 p-6">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-8xl font-black italic tracking-tighter bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent uppercase text-center"
        >
          MATH ARENA
        </motion.h1>

        <h2 className="text-2xl font-black italic text-gray-500 uppercase tracking-widest text-center">
          Select Academic Level
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full max-w-4xl">
          {[
            "K",
            "1",
            "2",
            "3",
            "4",
            "5",
            "6",
            "7",
            "8",
            "9-12",
            "College+",
          ].map((g) => (
            <button
              key={g}
              onClick={() => {
                setGrade(g as GradeLevel);
                setPhase("DIFFICULTY");
              }}
              className={`py-6 rounded-2xl font-black text-2xl transition-all border-2 ${grade === g ? "bg-nexus-cyan text-black border-nexus-cyan shadow-[0_0_30px_rgba(34,211,238,0.4)]" : "bg-white/5 border-white/10 text-white hover:bg-white/10"}`}
            >
              {g === "K"
                ? "KINDER"
                : g === "9-12"
                  ? "HS"
                  : g === "College+"
                    ? "UNIV"
                    : `G${g}`}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (internalSearching) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-12 text-center p-12">
        <div className="w-32 h-32 border-8 border-indigo-500 border-t-transparent rounded-full animate-spin shadow-[0_0_50px_rgba(99,102,241,0.2)]" />
        <h2 className="text-6xl font-black italic tracking-tighter animate-pulse uppercase">
          Syncing Arena...
        </h2>
        <button
          onClick={() => {
            leaveRoom();
            setIsOnline(false);
            setPhase("HUB");
          }}
          className="text-gray-500 hover:text-white uppercase font-black tracking-widest text-sm z-10 underline underline-offset-8 decoration-white/20"
        >
          Cancel Transmission
        </button>
      </div>
    );
  }

  if (phase === "DIFFICULTY") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-12 text-center p-6">
        <div className="space-y-2">
          <div className="text-nexus-cyan font-black text-sm uppercase tracking-[0.3em]">
            {grade === "K"
              ? "Kindergarten"
              : grade === "College+"
                ? "University"
                : `Grade ${grade}`}{" "}
            Initialized
          </div>
          <h2 className="text-6xl font-black italic text-white uppercase tracking-tighter">
            Choose Your Battle
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row gap-6 sm:gap-10 pt-6 sm:pt-12 w-full max-w-5xl px-4">
          <button
            onClick={() => {
              setIsOnline(false);
              setPhase("CHARACTER");
            }}
            className="flex-1 group relative p-8 sm:p-10 bg-white/5 border border-white/10 rounded-2xl sm:rounded-[3rem] hover:bg-white/10 transition-all text-center overflow-hidden"
          >
            <div className="text-2xl sm:text-4xl font-black italic text-nexus-cyan mb-2 uppercase">
              VS CPU
            </div>
            <div className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest">
              Neural Math Engine
            </div>
          </button>

          <button
            onClick={handleStartOnline}
            className="flex-1 group relative p-8 sm:p-10 bg-indigo-600/10 border border-indigo-500/20 rounded-2xl sm:rounded-[3rem] hover:bg-indigo-600/20 hover:border-indigo-500/50 transition-all text-center overflow-hidden"
          >
            <div className="text-2xl sm:text-4xl font-black italic text-indigo-400 mb-2 uppercase">
              Online Dual
            </div>
            <div className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest">
              {onlineCount} Duelists Active
            </div>
          </button>
        </div>

        <button
          onClick={() => setPhase("HUB")}
          className="text-gray-500 hover:text-white font-bold uppercase tracking-widest text-xs"
        >
          ← Change Grade
        </button>
      </div>
    );
  }

  if (phase === "CHARACTER") {
    return (
      <CharacterSelection
        onSelect={handleSelectCharacter}
        onBack={() => setPhase("DIFFICULTY")}
        searching={false}
      />
    );
  }

  return (
    <CombatSystem
      gameState={gameState}
      onEndGame={() => setPhase("RESULT")}
      onQuit={() => {
        leaveRoom();
        setPhase("HUB");
      }}
    />
  );
}
