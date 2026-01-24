"use client";

import React, { useState, useMemo } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";

interface ConnectFourRoomState extends Record<string, unknown> {
  board: ("R" | "Y" | null)[][];
  currentPlayer: "R" | "Y";
  winner: "R" | "Y" | "Draw" | null;
  seriesScore: Record<string, number>;
}

export default function ConnectFourGame() {
  const { user } = useAuth();

  const [userId] = useState(
    () => user?.id || `guest-${Math.random().toString(36).substring(2, 9)}`,
  );

  const {
    room: dbRoom,
    players: dbPlayers,
    joinOrCreateRoom,
  } = useSupabaseGame<ConnectFourRoomState, Record<string, unknown>>(
    "connectfour",
    userId,
    user?.email || "Guest",
  );

  // Fix cascading render
  const [internalSearching, setInternalSearching] = useState(false);
  const isSearching = useMemo(
    () => !dbRoom && internalSearching,
    [dbRoom, internalSearching],
  );

  const players = useMemo(() => dbPlayers, [dbPlayers]);

  const handleStartSearching = async () => {
    setInternalSearching(true);
    const code = `C4-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    await joinOrCreateRoom(code);
    setInternalSearching(false);
  };

  if (!dbRoom && !isSearching) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
        <h1 className="text-5xl font-black italic">CONNECT FOUR</h1>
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
      Connect Four Migration in Progress... (Database-Backed)
      <br />
      {isSearching
        ? "Searching for opponent..."
        : `Room: ${dbRoom?.code} | Players: ${players.length}`}
    </div>
  );
}
