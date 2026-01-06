"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth/AuthContext";
import { RealtimeChannel } from "@supabase/supabase-js";
import InfiltratorLobby from "./InfiltratorLobby";
import InfiltratorGameUI from "./InfiltratorGameUI";
import { InfiltratorPhase, InfiltratorPlayer, InfiltratorRoom } from "./types";
import ReconnectModal from "../common/ReconnectModal";
import ConfirmModal from "../common/ConfirmModal";

interface PresenceState {
  username: string;
  isHosting?: boolean;
  room?: InfiltratorRoom;
}

export default function InfiltratorGame() {
  const { user } = useAuth();

  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  // Lazy initialization for unique ID to avoid impure render errors
  const [userId] = useState(
    () => user?.id || `guest-${Math.random().toString(36).substring(2, 9)}`
  );

  const [phase, setPhase] = useState<InfiltratorPhase>("HOME");
  const [room, setRoom] = useState<InfiltratorRoom | null>(null);
  const [me, setMe] = useState<InfiltratorPlayer | null>(null);
  const [availableRooms, setAvailableRooms] = useState<InfiltratorRoom[]>([]);

  // Reconnect
  const [rejoinData, setRejoinData] = useState<{
    roomCode: string;
    me: InfiltratorPlayer;
    isHost: boolean;
  } | null>(null);

  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const supabaseMissing = !process.env.NEXT_PUBLIC_SUPABASE_URL;

  const handleLeave = useCallback(() => {
    // If we are host, notify others before leaving
    if (me?.isHost && roomChannelRef.current) {
      roomChannelRef.current.send({
        type: "broadcast",
        event: "HOST_LEFT",
      });
    }
    localStorage.removeItem("infilt_gameState");
    setRoom(null);
    setPhase("HOME");
    setMe(null);
    setShowLeaveConfirm(false);
  }, [me?.isHost]);

  // --- RECONNECT LOGIC ---
  useEffect(() => {
    const saved = localStorage.getItem("infilt_gameState");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Expire after 10 minutes
        if (Date.now() - parsed.timestamp < 10 * 60 * 1000) {
          // Wrap in timeout to avoid cascading render warning in some linters
          setTimeout(() => setRejoinData(parsed), 0);
        } else {
          localStorage.removeItem("infilt_gameState");
        }
      } catch {
        localStorage.removeItem("infilt_gameState");
      }
    }
  }, []);

  useEffect(() => {
    if (room && me) {
      localStorage.setItem(
        "infilt_gameState",
        JSON.stringify({
          roomCode: room.code,
          me,
          isHost: me.isHost,
          timestamp: Date.now(),
        })
      );
    }
  }, [room, me]);

  const clearRejoin = () => {
    localStorage.removeItem("infilt_gameState");
    setRejoinData(null);
  };

  const handleRejoin = () => {
    if (rejoinData) {
      setMe(rejoinData.me);
      setRoom({
        code: rejoinData.roomCode,
        name: "Rejoining...",
        hostId: rejoinData.isHost ? userId : "",
        host: rejoinData.isHost ? username : "Host",
        status: "LOBBY",
        players: [rejoinData.me],
        playerCount: 1,
        isPrivate: false,
        settings: { impostorCount: 1, discussionTime: 60, votingTime: 30 },
      });
      setPhase("LOBBY");
      setRejoinData(null);
    }
  };

  // --- ROOM LIST / LOBBY SYNC ---
  useEffect(() => {
    if (supabaseMissing || phase !== "HOME") return;

    const channel = supabase.channel("infiltrator-lobby");
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const activeRooms: InfiltratorRoom[] = [];

        Object.entries(state).forEach(([, presence]) => {
          (presence as unknown as PresenceState[]).forEach((p) => {
            if (p.isHosting && p.room) {
              activeRooms.push(p.room);
            }
          });
        });
        setAvailableRooms(activeRooms);
      })
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [supabaseMissing, phase]);

  // --- TRACK MYSELF AS HOST IF APPLICABLE ---
  useEffect(() => {
    const isMeHost = me?.isHost;
    if (supabaseMissing || !room || !isMeHost) return;

    const channel = supabase.channel("infiltrator-lobby");
    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({
          username,
          isHosting: true,
          room: {
            ...room,
            playerCount: room.players.length,
            status: phase === "GAME" ? "PLAYING" : "LOBBY",
          },
        });
      }
    });

    return () => {
      channel.unsubscribe();
    };
  }, [supabaseMissing, room, me?.isHost, phase, username]);

  // --- ROOM REALTIME ---
  useEffect(() => {
    if (supabaseMissing || !room) return;

    const channel = supabase.channel(`infiltrator-room-${room.code}`, {
      config: { presence: { key: userId } },
    });
    roomChannelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const activePlayers: InfiltratorPlayer[] = [];

        Object.values(state).forEach((presences) => {
          (presences as unknown as { player: InfiltratorPlayer }[]).forEach(
            (p) => {
              if (p.player) activePlayers.push(p.player);
            }
          );
        });

        // Update room players list
        setRoom((prev) => {
          if (!prev) {
            // If we had no room state (e.g. refresh), try to recover from presence
            const hostPlayer = activePlayers.find((p) => p.isHost);
            return {
              code: room?.code || "",
              name: hostPlayer
                ? `${hostPlayer.username}'s Ship`
                : "Rejoined Ship",
              hostId: hostPlayer?.id || "",
              host: hostPlayer?.username || "Unknown",
              status: "LOBBY",
              players: activePlayers,
              playerCount: activePlayers.length,
              isPrivate: false,
              settings: {
                impostorCount: 1,
                discussionTime: 60,
                votingTime: 30,
              },
            };
          }
          return {
            ...prev,
            players: activePlayers,
            playerCount: activePlayers.length,
          };
        });
      })
      .on("broadcast", { event: "GAME_START" }, () => {
        setPhase("GAME");
      })
      .on("broadcast", { event: "HOST_LEFT" }, () => {
        // Kick out of the game if host leaves
        handleLeave();
        alert("The host has closed the room.");
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          // Track my presence
          if (me) {
            await channel.track({ player: me });
          }
        }
      });

    return () => {
      supabase.removeChannel(channel);
      roomChannelRef.current = null;

      // Cleanup on unmount (navigation)
      if (me?.isHost && room) {
        // We don't have an easy way to broadcast here if the channel is gone,
        // but we can try to clear local state if we are intentionally leaving
      }
    };
  }, [room?.code, me, userId, supabaseMissing, room, handleLeave]);

  // Host Actions
  const createRoom = (name: string, isPrivate: boolean, password: string) => {
    const code = Math.random().toString(36).substring(2, 7).toUpperCase();
    const newMe: InfiltratorPlayer = {
      id: userId,
      username,
      isHost: true,
      isDead: false,
      color: "#3b82f6", // Default Blue
      avatarId: 1,
    };

    setMe(newMe);
    setRoom({
      code,
      name,
      hostId: userId,
      host: username,
      status: "LOBBY",
      players: [newMe],
      playerCount: 1,
      isPrivate,
      password: isPrivate ? password : undefined,
      settings: { impostorCount: 1, discussionTime: 60, votingTime: 30 },
    });
    setPhase("LOBBY");
  };

  const joinRoom = (code: string, password?: string) => {
    const newMe: InfiltratorPlayer = {
      id: userId,
      username,
      isHost: false,
      isDead: false,
      color: "#22c55e", // Default Green for joiners
      avatarId: Math.floor(Math.random() * 8) + 1,
    };
    setMe(newMe);

    // Find the room from available rooms
    const targetRoom = availableRooms.find((r) => r.code === code);

    setRoom({
      code,
      name: targetRoom?.name || "Unknown Ship",
      hostId: targetRoom?.hostId || "",
      host: targetRoom?.host || "Unknown",
      status: "LOBBY",
      players: [newMe],
      playerCount: 1,
      isPrivate: targetRoom?.isPrivate || false,
      password,
      settings: { impostorCount: 1, discussionTime: 60, votingTime: 30 },
    });
    setPhase("LOBBY");
  };

  const startGame = () => {
    if (room && room.hostId === userId) {
      supabase.channel(`infiltrator-room-${room.code}`).send({
        type: "broadcast",
        event: "GAME_START",
      });
      setPhase("GAME");
    }
  };

  const leaveGame = () => {
    if (phase === "HOME") return;
    setShowLeaveConfirm(true);
  };

  return (
    <div className="w-full min-h-screen bg-nexus-dark text-white font-sans overflow-hidden">
      <AnimatePresence mode="wait">
        {phase === "HOME" && (
          <InfiltratorLobby
            key="home"
            mode="HOME"
            onCreate={createRoom}
            onJoin={joinRoom}
            username={username}
            availableRooms={availableRooms}
          />
        )}
        {phase === "LOBBY" && room && me && (
          <InfiltratorLobby
            key="lobby"
            mode="LOBBY"
            room={room}
            me={me}
            onStart={startGame}
            onLeave={leaveGame}
            username={username}
          />
        )}
        {phase === "GAME" && room && me && (
          <InfiltratorGameUI
            room={room}
            me={me}
            onAction={(action) => console.log(action)}
          />
        )}
      </AnimatePresence>

      <ReconnectModal
        isOpen={!!rejoinData}
        gameName="Infiltrator"
        roomCode={rejoinData?.roomCode || ""}
        onConfirm={handleRejoin}
        onDecline={clearRejoin}
      />

      <ConfirmModal
        isOpen={showLeaveConfirm}
        title="Abort Mission?"
        message={
          me?.isHost
            ? "As the Captain, leaving will scuttle the ship for all crew members."
            : "Are you sure you want to return to orbit?"
        }
        confirmText="Acknowledge"
        danger={me?.isHost}
        onConfirm={handleLeave}
        onCancel={() => setShowLeaveConfirm(false)}
      />
    </div>
  );
}
