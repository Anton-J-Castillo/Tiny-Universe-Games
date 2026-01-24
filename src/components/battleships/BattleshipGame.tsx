"use client";

import { useState, useMemo } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";

type GamePhase = "HUB" | "SEARCHING" | "PLACEMENT" | "BATTLE" | "RESULT";

interface BattleshipRoomState extends Record<string, unknown> {
  myTurnUserId: string | null;
  hits: Record<string, { r: number; c: number }[]>;
  misses: Record<string, { r: number; c: number }[]>;
  seriesScore: Record<string, number>;
}

interface Ship {
  type: string;
  positions: { r: number; c: number }[];
  sunk: boolean;
}

interface BattleshipPlayerMetadata extends Record<string, unknown> {
  ships: Ship[];
}

export default function BattleshipGame() {
  const { user } = useAuth();

  const [userId] = useState(
    () => user?.id || `guest-${Math.random().toString(36).substring(2, 9)}`,
  );

  const {
    room: dbRoom,
    players: dbPlayers,
    joinOrCreateRoom,
  } = useSupabaseGame<BattleshipRoomState, BattleshipPlayerMetadata>(
    "battleships",
    userId,
    user?.email || "Guest",
  );

  // Fix cascading render and missing dependency
  const phase = useMemo<GamePhase>(() => {
    if (!dbRoom) return "HUB";
    if (dbRoom.status === "LOBBY") return "SEARCHING";
    if (dbRoom.status === "PLAYING") return "BATTLE";
    if (dbRoom.status === "FINISHED") return "RESULT";
    return "HUB";
  }, [dbRoom]);

  const players = useMemo(() => dbPlayers, [dbPlayers]);

  const handleStartSearching = async () => {
    const code = `BS-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    await joinOrCreateRoom(code);
  };

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
        <h1 className="text-5xl font-black italic">BATTLESHIPS</h1>
        <button
          onClick={handleStartSearching}
          disabled={!user}
          className="px-12 py-6 bg-white/5 border rounded-2xl"
        >
          {user ? "ONLINE BATTLE" : "LOGIN TO PLAY"}
        </button>
      </div>
    );
  }

  return (
    <div className="p-8 text-center">
      Battleship Migration in Progress... (Database-Backed)
      <br />
      Room: {dbRoom?.code} | Players: {players.length} | Phase: {phase}
    </div>
  );
}
