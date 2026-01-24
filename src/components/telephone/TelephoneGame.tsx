"use client";

import React, { useState, useMemo, useCallback } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";

type GamePhase = "HOME" | "LOBBY" | "ASSIGN_WORDS" | "PLAYING" | "RESULT";
type StepType = "WORD" | "DRAW" | "GUESS";

interface ChainStep {
  type: StepType;
  content: string;
  author: string;
}

interface Chain {
  owner: string;
  steps: ChainStep[];
}

interface TelephoneRoomState extends Record<string, unknown> {
  name: string;
  chains: Record<string, Chain>;
  round: number;
}

export default function TelephoneGame() {
  const { user } = useAuth();

  const [userId] = useState(
    () => user?.id || `guest-${Math.random().toString(36).substring(2, 9)}`,
  );

  const {
    room: dbRoom,
    players: dbPlayers,
    joinOrCreateRoom,
    updateRoomState,
    updateRoomStatus,
  } = useSupabaseGame<TelephoneRoomState, Record<string, unknown>>(
    "telephone",
    userId,
    user?.email || "Guest",
  );

  // Fix cascading render and missing dependency
  const phase = useMemo<GamePhase>(() => {
    if (!dbRoom) return "HOME";
    if (dbRoom.status === "LOBBY") return "LOBBY";
    if (dbRoom.status === "PLAYING") return "PLAYING";
    if (dbRoom.status === "FINISHED") return "RESULT";
    return "HOME";
  }, [dbRoom]);

  const [roomNameInput, setRoomNameInput] = useState(
    `${user?.email || "Sage"}'s Party`,
  );
  const [showCreateModal, setShowCreateModal] = useState(false);

  const players = useMemo(() => {
    return dbPlayers.map((p) => ({
      username: p.username,
      isHost: p.is_host,
      ready: p.is_ready,
    }));
  }, [dbPlayers]);

  const isHost = dbRoom?.host_id === userId;

  const handleCreateRoom = useCallback(async () => {
    const code = `TEL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    await joinOrCreateRoom(code);
    await updateRoomState({ name: roomNameInput, chains: {}, round: 0 });
    setShowCreateModal(false);
  }, [joinOrCreateRoom, roomNameInput, updateRoomState]);

  const startGame = useCallback(async () => {
    if (!isHost || !dbRoom) return;
    const initialChains: Record<string, Chain> = {};
    players.forEach((p) => {
      initialChains[p.username] = { owner: p.username, steps: [] };
    });

    await updateRoomState({ chains: initialChains, round: 0 });
    await updateRoomStatus("PLAYING");
  }, [isHost, dbRoom, players, updateRoomState, updateRoomStatus]);

  if (phase === "HOME") {
    return (
      <div className="flex flex-col gap-8 max-w-6xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center">
          <h1 className="text-4xl font-black italic">Telestrations</h1>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 bg-nexus-cyan rounded-xl font-black"
          >
            CREATE ROOM
          </button>
        </div>

        {showCreateModal && (
          <div className="p-4 bg-white/5 border rounded-xl flex flex-col gap-4">
            <input
              value={roomNameInput}
              onChange={(e) => setRoomNameInput(e.target.value)}
              className="bg-white/10 p-2 rounded"
            />
            <button
              onClick={handleCreateRoom}
              className="bg-nexus-blue p-2 rounded"
            >
              Initialize
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-8 text-center" onClick={startGame}>
      Telephone Game Migration in Progress... (Database-Backed)
      <br />
      Players: {players.length}
    </div>
  );
}
