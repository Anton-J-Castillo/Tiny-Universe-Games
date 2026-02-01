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
  // Online Sync
  playerHp: number;
  playerMaxHp: number;
  playerStamina: number;
  opponentHp: number;
  opponentMaxHp: number;
  opponentStamina: number;
  turn: "Player" | "Opponent";
  lastAction?: MathArenaRoomState["lastAction"];
}

interface MathArenaRoomState extends Record<string, unknown> {
  round: number;
  hostReady: boolean;
  guestReady: boolean;
  hostCharacter?: Character;
  guestCharacter?: Character;
  grade?: GradeLevel;
  rematch_requested_by?: string | null;
  rematch_accepted_by?: string | null;
  // Combat Sync
  turn?: "host" | "guest";
  hostHp?: number;
  guestHp?: number;
  hostStamina?: number;
  guestStamina?: number;
  lastAction?: {
    type: "attack" | "rest";
    playerId: string;
    cost?: number;
    result: "hit" | "miss" | "rested";
    timestamp: number;
  } | null;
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
    players,
    onlineCount,
    findOrCreateMatch,
    updateRoom,
    updateRoomState,
    updateRoomStatus,
    leaveRoom,
    requestRematch,
    acceptRematch,
    declineRematch,
  } = useSupabaseGame<MathArenaRoomState, Record<string, unknown>>(
    "matharena",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);

  // AUTO-TRANSITION: When match found, move to CHARACTER phase
  React.useEffect(() => {
    if (
      isOnline &&
      dbRoom &&
      dbRoom.status === "LOBBY" &&
      players.length === 2
    ) {
      if (phase === "HUB" || phase === "DIFFICULTY") {
        setPhase("CHARACTER");
        setInternalSearching(false);
      }
    }
  }, [isOnline, dbRoom, phase, players.length]);

  // AUTO-TRANSITION: Move to PLAYING when both are ready
  React.useEffect(() => {
    if (isOnline && dbRoom && phase === "CHARACTER") {
      const bothReady = dbRoom.state?.hostReady && dbRoom.state?.guestReady;
      if (bothReady) {
        setPhase("PLAYING");
      }
    }
  }, [isOnline, dbRoom, phase]);

  // AUTO-EXIT: Return to hub if opponent leaves mid-game
  React.useEffect(() => {
    if (
      isOnline &&
      dbRoom &&
      !internalSearching &&
      phase !== "HUB" &&
      phase !== "DIFFICULTY" &&
      players.length < 2
    ) {
      console.log("[MathArena] Opponent left. Returning to hub.");
      const timer = setTimeout(() => {
        leaveRoom();
        setIsOnline(false);
        setPhase("HUB");
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOnline, dbRoom, internalSearching, phase, leaveRoom, players.length]);

  // Sync state from DB
  const gameState = useMemo<GameState>(() => {
    const isHost = dbRoom?.host_id === userId;
    const s = dbRoom?.state;

    const myHp = isHost ? s?.hostHp : s?.guestHp;
    const oppHp = isHost ? s?.guestHp : s?.hostHp;
    const myStam = isHost ? s?.hostStamina : s?.guestStamina;
    const oppStam = isHost ? s?.guestStamina : s?.hostStamina;

    const myChar = character;
    const oppChar =
      (isHost ? s?.guestCharacter : s?.hostCharacter) || "Warrior";

    const myMaxHp = myChar === "Warrior" ? 120 : 80;
    const oppMaxHp = oppChar === "Warrior" ? 120 : 80;

    let derivedTurn: "Player" | "Opponent" = "Player";
    if (isOnline && s?.turn) {
      const isMyTurn =
        (isHost && s.turn === "host") || (!isHost && s.turn === "guest");
      derivedTurn = isMyTurn ? "Player" : "Opponent";
    }

    return {
      grade: s?.grade || grade,
      character: myChar,
      opponentCharacter: oppChar,
      isGameOver: dbRoom?.status === "FINISHED",
      winner: null,
      playerHp: typeof myHp === "number" ? myHp : myMaxHp,
      playerMaxHp: myMaxHp,
      playerStamina: typeof myStam === "number" ? myStam : 50,
      opponentHp: typeof oppHp === "number" ? oppHp : oppMaxHp,
      opponentMaxHp: oppMaxHp,
      opponentStamina: typeof oppStam === "number" ? oppStam : 50,
      turn: derivedTurn,
      lastAction: s?.lastAction,
    };
  }, [dbRoom, userId, grade, character, isOnline]);

  // --- Rematch Logic (Host Only) ---
  React.useEffect(() => {
    const handleRematchTransition = async () => {
      if (
        dbRoom &&
        dbRoom.rematch_accepted_by &&
        dbRoom.host_id === userId &&
        isOnline
      ) {
        // swap the character for the next round if we want, or just reset.
        // For now, Math Arena just increments round.
        const nextRound = (dbRoom.state?.round || 0) + 1;

        await updateRoom({
          status: "PLAYING" as const,
          state: {
            ...dbRoom.state,
            round: nextRound,
            hostReady: true,
            guestReady: true,
            rematch_requested_by: null,
            rematch_accepted_by: null,
          } as Partial<MathArenaRoomState>,
        });
      }
    };

    if (dbRoom?.state?.rematch_accepted_by && dbRoom.host_id === userId) {
      handleRematchTransition();
    }
  }, [dbRoom, userId, isOnline, updateRoom]);

  const handleStartOnline = async () => {
    setIsOnline(true);
    setInternalSearching(true);
    await findOrCreateMatch().catch(() => setInternalSearching(false));
    // We clear internalSearching in the useEffect above once 2 players are present
    // or if the match creation fails.
  };

  const handleSelectCharacter = async (char: Character) => {
    setCharacter(char);
    if (isOnline && dbRoom) {
      const isHost = dbRoom.host_id === userId;
      const updates: Partial<MathArenaRoomState> = {
        [isHost ? "hostCharacter" : "guestCharacter"]: char,
        [isHost ? "hostReady" : "guestReady"]: true,
        grade: grade,
      };

      // If both are ready now, initialize combat stats
      const otherReady = isHost
        ? dbRoom.state?.guestReady
        : dbRoom.state?.hostReady;
      if (otherReady) {
        updates.turn = "host";
        updates.hostHp =
          (updates.hostCharacter || dbRoom.state?.hostCharacter) === "Warrior"
            ? 120
            : 80;
        updates.guestHp =
          (updates.guestCharacter || dbRoom.state?.guestCharacter) === "Warrior"
            ? 120
            : 80;
        updates.hostStamina = 50;
        updates.guestStamina = 50;
      }

      await updateRoomState(updates);
    } else {
      setPhase("PLAYING");
    }
  };

  const [hubView, setHubView] = useState<"MAIN" | "DIFFICULTY">("MAIN");

  if (phase === "HUB" && !internalSearching && (!isOnline || !dbRoom)) {
    if (hubView === "MAIN") {
      return (
        <div className="flex flex-col items-center justify-center min-h-[85vh] gap-12 py-12 px-6 bg-background text-foreground">
          <motion.h1
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="text-7xl sm:text-9xl font-black italic tracking-tighter text-foreground uppercase text-center leading-none"
          >
            MATH ARENA
          </motion.h1>

          <div className="w-full max-w-xl space-y-6">
            <button
              onClick={handleStartOnline}
              className="w-full group relative p-10 bg-linear-to-br from-nexus-blue to-nexus-violet rounded-[3rem] hover:scale-[1.02] transition-all overflow-hidden shadow-2xl border-4 border-white/20"
            >
              <div className="relative z-10 space-y-2 text-center">
                <div className="text-4xl font-black italic text-white uppercase tracking-tighter">
                  Online Match
                </div>
                <div className="text-xs font-bold text-white/70 uppercase tracking-widest">
                  Challenge the Universe
                </div>
              </div>
              <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>

            <button
              onClick={() => setHubView("DIFFICULTY")}
              className="w-full p-8 bg-card border-4 border-nexus-cyan/30 rounded-[2.5rem] hover:bg-nexus-cyan/5 hover:border-nexus-cyan/50 transition-all text-center flex flex-col items-center gap-2 group"
            >
              <div className="text-xl font-black text-nexus-cyan uppercase tracking-widest group-hover:scale-105 transition-transform">
                Difficulty:{" "}
                {grade === "K"
                  ? "KNDR"
                  : grade === "College+"
                    ? "UNIV"
                    : `Grade ${grade}`}
              </div>
              <div className="text-[10px] font-bold text-nexus-cyan/60 uppercase tracking-[0.3em]">
                Click to Change Sector
              </div>
            </button>
          </div>
        </div>
      );
    }

    const sectors = [
      {
        name: "Foundation Sector",
        levels: ["K", "1", "2"],
        color: "text-nexus-cyan",
        borderColor: "border-nexus-cyan/20",
        glowColor: "rgba(34,211,238,0.4)",
      },
      {
        name: "Growth Sector",
        levels: ["3", "4", "5", "6", "7", "8"],
        color: "text-blue-400",
        borderColor: "border-blue-500/20",
        glowColor: "rgba(59,130,246,0.3)",
      },
      {
        name: "Mastery Sector",
        levels: ["9-12", "College+"],
        color: "text-nexus-purple",
        borderColor: "border-nexus-purple/20",
        glowColor: "rgba(168,85,247,0.3)",
      },
    ];

    return (
      <div className="flex flex-col items-center justify-center min-h-[85vh] gap-12 py-12 px-6 bg-background text-foreground">
        <div className="flex items-center justify-between w-full max-w-5xl">
          <button
            onClick={() => setHubView("MAIN")}
            className="text-muted-foreground hover:text-foreground font-black uppercase tracking-widest text-sm flex items-center gap-2"
          >
            ← Back to HQ
          </button>
          <h2 className="text-4xl font-black italic tracking-tighter text-foreground uppercase">
            Difficulty Select
          </h2>
          <div className="w-24" />
        </div>

        <div className="w-full max-w-5xl space-y-12">
          {sectors.map((sector) => (
            <div key={sector.name} className="space-y-6">
              <div className="flex items-center gap-4">
                <span
                  className={`text-[10px] font-black uppercase tracking-[0.4em] ${sector.color} whitespace-nowrap`}
                >
                  {sector.name}
                </span>
                <div
                  className={`h-px flex-1 bg-linear-to-r from-border to-transparent`}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                {sector.levels.map((g) => (
                  <button
                    key={g}
                    onClick={() => {
                      setGrade(g as GradeLevel);
                      setHubView("MAIN");
                    }}
                    className={`group relative py-6 rounded-2xl font-black text-xl sm:text-2xl transition-all border-4 overflow-hidden ${grade === g ? `bg-card text-foreground border-kid-blue shadow-xl scale-105` : "bg-card border-border text-foreground hover:bg-muted"}`}
                  >
                    <div className="relative z-10">
                      {g === "K"
                        ? "KNDR"
                        : g === "9-12"
                          ? "HS"
                          : g === "College+"
                            ? "UNIV"
                            : `G${g}`}
                    </div>
                    {grade === g && (
                      <div className="absolute inset-x-0 bottom-0 h-1.5 bg-kid-blue" />
                    )}
                  </button>
                ))}
              </div>
            </div>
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
          {players.length >= 2 || (dbRoom && players.length === 2)
            ? "Match Found!"
            : "Syncing Arena..."}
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
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-12 text-center p-6 bg-background">
        <div className="space-y-2">
          <div className="text-nexus-cyan font-black text-sm uppercase tracking-[0.3em]">
            {grade === "K"
              ? "Kindergarten"
              : grade === "College+"
                ? "University"
                : `Grade ${grade}`}{" "}
            Initialized
          </div>
          <h2 className="text-6xl font-black italic text-foreground uppercase tracking-tighter">
            Choose Your Battle
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row gap-6 sm:gap-10 pt-6 sm:pt-12 w-full max-w-5xl px-4">
          <button
            onClick={() => {
              setIsOnline(false);
              setPhase("CHARACTER");
            }}
            className="flex-1 group relative p-8 sm:p-10 bg-card border-4 border-kid-blue rounded-2xl sm:rounded-[3rem] hover:scale-[1.02] transition-all text-center overflow-hidden shadow-xl"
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
            className="flex-1 group relative p-8 sm:p-10 bg-card border-4 border-kid-purple rounded-2xl sm:rounded-[3rem] hover:scale-[1.02] transition-all text-center overflow-hidden shadow-xl"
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
    // Online Handshake: Ensure both players have selected characters before combat starts
    const bothReady = dbRoom?.state?.hostReady && dbRoom?.state?.guestReady;
    const isHost = dbRoom?.host_id === userId;
    const myReadyFlag = isHost
      ? dbRoom?.state?.hostReady
      : dbRoom?.state?.guestReady;

    if (isOnline && myReadyFlag && !bothReady) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[80vh] gap-12 text-center p-12">
          <div className="w-32 h-32 border-8 border-nexus-cyan border-t-transparent rounded-full animate-spin shadow-3xl" />
          <h2 className="text-4xl font-black italic tracking-tighter animate-pulse uppercase">
            Waiting for Duelist...
          </h2>
          <p className="text-gray-500 font-bold uppercase tracking-widest text-xs">
            Establishing Combat Parameters
          </p>
        </div>
      );
    }

    return (
      <CharacterSelection
        onSelect={handleSelectCharacter}
        onBack={() => {
          if (isOnline) {
            leaveRoom();
            setIsOnline(false);
          }
          setPhase("DIFFICULTY");
        }}
        searching={false}
      />
    );
  }

  return (
    <CombatSystem
      key={dbRoom?.state?.round || 0}
      gameState={gameState}
      opponentName={
        players.find((p) => p.user_id !== userId)?.username || "Opponent"
      }
      onEndGame={() => {
        if (isOnline) {
          updateRoomStatus("FINISHED");
        } else {
          setPhase("RESULT");
        }
      }}
      onQuit={() => {
        leaveRoom();
        setPhase("HUB");
      }}
      isOnline={isOnline}
      isHost={dbRoom?.host_id === userId}
      rematchRequestedBy={dbRoom?.state?.rematch_requested_by}
      userId={userId}
      requestRematch={requestRematch}
      acceptRematch={acceptRematch}
      declineRematch={declineRematch}
      updateRoomState={updateRoomState}
    />
  );
}
