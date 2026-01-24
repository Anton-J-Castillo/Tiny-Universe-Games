"use client";

import React, { useState, useMemo } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";

type MatchPhase = "HUB" | "SEARCHING" | "PLAYING" | "RESULT";

interface ChessRoomState extends Record<string, unknown> {
  fen: string;
  lastMove: { from: string; to: string } | null;
  history: string[];
}

export default function ChessGame() {
  const { user } = useAuth();

  const [userId] = useState(
    () => user?.id || `guest-${Math.random().toString(36).substring(2, 9)}`,
  );

  const {
    room: dbRoom,
    players: dbPlayers,
    joinOrCreateRoom,
  } = useSupabaseGame<ChessRoomState, Record<string, unknown>>(
    "chess",
    userId,
    user?.email || "Guest",
  );

  // Fix cascading render and missing dependency
  const phase = useMemo<MatchPhase>(() => {
    if (!dbRoom) return "HUB";
    if (dbRoom.status === "LOBBY") return "SEARCHING";
    if (dbRoom.status === "PLAYING") return "PLAYING";
    if (dbRoom.status === "FINISHED") return "RESULT";
    return "HUB";
  }, [dbRoom]);

  const players = useMemo(() => dbPlayers, [dbPlayers]);

  const handleStartSearching = async () => {
    const code = `CH-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    await joinOrCreateRoom(code);
  };

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
        <h1 className="text-5xl font-black italic">CHESS</h1>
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
      Chess Migration in Progress... (Database-Backed)
      <br />
      Room: {dbRoom?.code} | Players: {players.length} | Phase: {phase}
    </div>
  );
}
