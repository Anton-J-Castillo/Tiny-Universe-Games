"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth/AuthContext";
import { RealtimeChannel } from "@supabase/supabase-js";
import InfiltratorLobby from "@/components/infiltrator/InfiltratorLobby";
import InfiltratorGameUI from "./InfiltratorGameUI";
import {
  InfiltratorPhase,
  InfiltratorPlayer,
  InfiltratorRoom,
  RoomName,
  InfiltratorTask,
  InfiltratorRole,
} from "./types";
import { getRandomTasks } from "./tasks";
import ReconnectModal from "../common/ReconnectModal";
import ConfirmModal from "../common/ConfirmModal";
import { InfiltratorNotification, NoteEventPayload } from "./types";

const determineDrop = (chance: number) => Math.random() < chance;

interface PresenceState {
  username: string;
  isHosting?: boolean;
  room?: InfiltratorRoom;
}

export default function InfiltratorGame() {
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";
  const [userId] = useState(
    () => user?.id || `guest-${Math.random().toString(36).substring(2, 9)}`
  );

  const [phase, setPhase] = useState<InfiltratorPhase>("HOME");
  const [room, setRoom] = useState<InfiltratorRoom | null>(null);
  const [me, setMe] = useState<InfiltratorPlayer | null>(null);
  const [availableRooms, setAvailableRooms] = useState<InfiltratorRoom[]>([]);
  const [rejoinData, setRejoinData] = useState<{
    roomCode: string;
    me: InfiltratorPlayer;
    isHost: boolean;
  } | null>(null);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [hostLeft, setHostLeft] = useState(false);
  const [notification, setNotification] =
    useState<InfiltratorNotification | null>(null);

  const meRef = useRef<InfiltratorPlayer | null>(null);
  const roomRef = useRef<InfiltratorRoom | null>(null);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const hasCheckedReconnect = useRef(false);
  const supabaseMissing = !process.env.NEXT_PUBLIC_SUPABASE_URL;

  const handleLeave = useCallback(() => {
    if (me?.isHost && roomChannelRef.current) {
      roomChannelRef.current.send({ type: "broadcast", event: "HOST_LEFT" });
    }
    localStorage.removeItem("infilt_gameState");
    setRoom(null);
    setPhase("HOME");
    setMe(null);
    setShowLeaveConfirm(false);
    setHostLeft(false);
  }, [me?.isHost]);

  // --- RECONNECT LOGIC ---
  useEffect(() => {
    if (phase !== "HOME" || hasCheckedReconnect.current) return;
    hasCheckedReconnect.current = true;
    const saved = localStorage.getItem("infilt_gameState");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Date.now() - parsed.timestamp < 10 * 60 * 1000) {
          setTimeout(() => setRejoinData(parsed), 0);
        } else {
          localStorage.removeItem("infilt_gameState");
        }
      } catch {
        localStorage.removeItem("infilt_gameState");
      }
    }
  }, [phase]);

  useEffect(() => {
    meRef.current = me;
    roomRef.current = room;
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
        status: "LOBBY",
        subPhase: "TASKS",
        phaseTimer: 120,
        players: [rejoinData.me],
        playerCount: 1,
        isPrivate: false,
        settings: {
          impostorCount: 1,
          discussionTime: 120,
          votingTime: 30,
          tasksTime: 120,
          lightsOutTime: 60,
        },
        movementLogs: [],
      });
      setPhase("LOBBY");
      setRejoinData(null);
    }
  };

  // --- LOBBY SYNC ---
  useEffect(() => {
    if (supabaseMissing || phase !== "HOME") return;
    const channel = supabase.channel("infiltrator-lobby");
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const activeRooms: InfiltratorRoom[] = [];
        Object.entries(state).forEach(([, presence]) => {
          (presence as unknown as PresenceState[]).forEach((p) => {
            if (p.isHosting && p.room && p.room.status === "LOBBY") {
              activeRooms.push(p.room);
            }
          });
        });
        setAvailableRooms(activeRooms);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabaseMissing, phase]);

  // --- HOST TRACKING ---
  useEffect(() => {
    if (supabaseMissing || !me?.isHost || !room || phase === "HOME") return;
    const channel = supabase.channel("infiltrator-lobby");
    const trackHost = async () => {
      await channel.track({
        username,
        isHosting: true,
        room: {
          ...room,
          playerCount: room.players.length,
          status: phase === "PLAYING" ? "PLAYING" : "LOBBY",
        },
      });
    };
    if (channel.state === "joined") trackHost();
    else
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") trackHost();
      });
  }, [
    room?.players.length,
    phase,
    room?.code,
    username,
    me?.isHost,
    room,
    supabaseMissing,
  ]);

  // --- ROOM REALTIME ---
  useEffect(() => {
    if (supabaseMissing || !room?.code) return;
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

        setRoom((prev: InfiltratorRoom | null) => {
          if (!prev) {
            const hostPlayer = activePlayers.find((p) => p.isHost);
            return {
              code: room?.code || "",
              name: hostPlayer
                ? `${hostPlayer.username}'s Ship`
                : "Rejoined Ship",
              hostId: hostPlayer?.id || "",
              status: "LOBBY",
              subPhase: "TASKS",
              phaseTimer: 120,
              players: activePlayers,
              playerCount: activePlayers.length,
              isPrivate: false,
              settings: {
                impostorCount: 1,
                discussionTime: 120,
                votingTime: 30,
                tasksTime: 120,
                lightsOutTime: 60,
              },
              movementLogs: [],
            };
          }
          return {
            ...prev,
            players: activePlayers,
            playerCount: activePlayers.length,
          };
        });
      })
      .on("broadcast", { event: "GAME_START" }, ({ payload }) => {
        if (payload && payload.assignments) {
          const myAssignment = payload.assignments[userId];
          if (myAssignment) {
            setMe((prev: InfiltratorPlayer | null) =>
              prev
                ? {
                    ...prev,
                    role: myAssignment.role,
                    tasks: myAssignment.tasks,
                  }
                : null
            );
          }
        }
        // Force update room status locally so UI reacts immediately
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                status: "PLAYING",
                subPhase: "TASKS",
                phaseTimer: prev.settings.tasksTime,
              }
            : null
        );
        setPhase("PLAYING");
      })
      .on("broadcast", { event: "HOST_LEFT" }, () => setHostLeft(true))
      .on("broadcast", { event: "NOTE_EVENT" }, ({ payload }) => {
        const { senderId, targetId, message, isDropped, roomName } =
          payload as NoteEventPayload;
        const isForMe = targetId === userId;
        const amInSameRoom = meRef.current?.currentRoom === roomName;

        if (isDropped && amInSameRoom) {
          setNotification({
            id: Math.random().toString(),
            type: "NOTE",
            message: `Dropped Note in ${roomName}: "${message}"`,
            isDropped: true,
            senderId,
          });
        } else if (isForMe && !isDropped) {
          setNotification({
            id: Math.random().toString(),
            type: "NOTE",
            message: `Whisper from Crew: "${message}"`,
            isDropped: false,
            senderId,
          });
        }
      })
      .on("broadcast", { event: "PHASE_CHANGE" }, ({ payload }) => {
        setRoom((prev: InfiltratorRoom | null) =>
          prev
            ? {
                ...prev,
                subPhase: payload.subPhase,
                phaseTimer: payload.phaseTimer,
              }
            : null
        );
        setMe((prev: InfiltratorPlayer | null) =>
          prev ? { ...prev, hasUsedAbilityThisPhase: false } : null
        );
      })
      .on("broadcast", { event: "REVEAL_ROLE" }, ({ payload }) => {
        setRoom((prev: InfiltratorRoom | null) => {
          if (!prev) return null;
          return {
            ...prev,
            players: prev.players.map((p) =>
              p.id === payload.targetId ? { ...p, isRevealed: true } : p
            ),
          };
        });
      })
      .on("broadcast", { event: "MOVEMENT_LOG" }, ({ payload }) => {
        setRoom((prev: InfiltratorRoom | null) => {
          if (!prev) return null;
          const newLog = {
            playerId: payload.playerId,
            room: payload.room,
            timestamp: new Date().toISOString(),
          };
          return { ...prev, movementLogs: [...prev.movementLogs, newLog] };
        });
      })
      .on("broadcast", { event: "PROTECT_PLAYER" }, ({ payload }) => {
        setRoom((prev: InfiltratorRoom | null) => {
          if (!prev) return null;
          return {
            ...prev,
            players: prev.players.map((p) =>
              p.id === payload.targetId
                ? { ...p, protectedBy: payload.doctorId }
                : p
            ),
          };
        });
      })
      .on("broadcast", { event: "KILL_ATTEMPT" }, ({ payload }) => {
        setRoom((prev: InfiltratorRoom | null) => {
          if (!prev) return null;
          const victim = prev.players.find(
            (p: InfiltratorPlayer) => p.id === payload.targetId
          );
          const wasProtected = victim?.protectedBy && !payload.isAssassin;

          if (wasProtected) {
            return {
              ...prev,
              lastKillOutcome: {
                victimId: payload.targetId,
                wasProtected: true,
                killerId: payload.killerId,
              },
            };
          } else {
            if (payload.targetId === userId)
              setMe((m) => (m ? { ...m, isDead: true } : null));
            return {
              ...prev,
              players: prev.players.map((p) =>
                p.id === payload.targetId ? { ...p, isDead: true } : p
              ),
              lastKillOutcome: {
                victimId: payload.targetId,
                wasProtected: false,
                killerId: payload.killerId,
              },
            };
          }
        });
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED" && meRef.current) {
          await channel.track({ player: meRef.current });
        }
      });

    return () => {
      supabase.removeChannel(channel);
      roomChannelRef.current = null;
    };
  }, [supabaseMissing, room?.code, userId, meRef]);

  useEffect(() => {
    if (
      roomChannelRef.current &&
      roomChannelRef.current.state === "joined" &&
      me
    ) {
      roomChannelRef.current.track({ player: me });
    }
  }, [me]);

  // --- PHASE TIMER (ALL PLAYERS) ---
  useEffect(() => {
    // Run timer for everyone so UI updates smoothly
    if (phase !== "PLAYING") return;

    const tick = setInterval(() => {
      setRoom((prev: InfiltratorRoom | null) => {
        if (!prev || prev.status !== "PLAYING") return prev;

        const nextTimer = prev.phaseTimer - 1;

        // HOST handles phase changes
        if (nextTimer <= 0 && meRef.current?.isHost) {
          const nextSubPhase =
            prev.subPhase === "TASKS" ? "LIGHTS_OUT" : "TASKS";
          const nextTime =
            nextSubPhase === "TASKS"
              ? prev.settings.tasksTime
              : prev.settings.lightsOutTime;

          roomChannelRef.current?.send({
            type: "broadcast",
            event: "PHASE_CHANGE",
            payload: { subPhase: nextSubPhase, phaseTimer: nextTime },
          });
          return { ...prev, subPhase: nextSubPhase, phaseTimer: nextTime };
        }

        // CLIENTS just clamp at 0 and wait for broadcast
        if (nextTimer < 0) return prev;

        return { ...prev, phaseTimer: nextTimer };
      });
    }, 1000);

    return () => clearInterval(tick);
  }, [phase]);

  // Actions
  const createRoom = (name: string, isPrivate: boolean) => {
    const code = Math.random().toString(36).substring(2, 7).toUpperCase();
    const newMe: InfiltratorPlayer = {
      id: userId,
      username,
      isHost: true,
      role: "CREW",
      isDead: false,
      color: "#3b82f6",
      avatarId: 1,
      currentRoom: "Cafeteria",
      tasks: [],
      hasUsedAbilityThisPhase: false,
      hasUsedOneTimeAbility: false,
    };
    setMe(newMe);
    setRoom({
      code,
      name,
      hostId: userId,
      status: "LOBBY",
      subPhase: "TASKS",
      phaseTimer: 120,
      players: [newMe],
      playerCount: 1,
      isPrivate,
      settings: {
        impostorCount: 1,
        discussionTime: 120,
        votingTime: 30,
        tasksTime: 120,
        lightsOutTime: 60,
      },
      movementLogs: [],
    });
    setPhase("LOBBY");
  };

  const joinRoom = (code: string) => {
    const newMe: InfiltratorPlayer = {
      id: userId,
      username,
      isHost: false,
      role: "CREW",
      isDead: false,
      color: "#22c55e",
      avatarId: Math.floor(Math.random() * 8) + 1,
      currentRoom: "Cafeteria",
      tasks: [],
      hasUsedAbilityThisPhase: false,
      hasUsedOneTimeAbility: false,
    };
    setMe(newMe);
    const targetRoom = availableRooms.find((r) => r.code === code);
    setRoom({
      code,
      name: targetRoom?.name || "Unknown Ship",
      hostId: targetRoom?.hostId || "",
      status: "LOBBY",
      subPhase: "TASKS",
      phaseTimer: 120,
      players: [newMe],
      playerCount: 1,
      isPrivate: targetRoom?.isPrivate || false,
      settings: targetRoom?.settings || {
        impostorCount: 1,
        discussionTime: 120,
        votingTime: 30,
        tasksTime: 120,
        lightsOutTime: 60,
      },
      movementLogs: [],
    });
    setPhase("LOBBY");
  };

  const startGame = () => {
    if (room && room.hostId === userId && roomChannelRef.current) {
      const players = room.players;
      const shuffled = [...players].sort(() => Math.random() - 0.5);
      const assignments: Record<
        string,
        { role: InfiltratorRole; tasks: InfiltratorTask[] }
      > = {};

      let ptr = 0;
      const infCount = Math.max(1, Math.floor(players.length / 5));
      for (let i = 0; i < infCount; i++)
        assignments[shuffled[ptr++].id] = { role: "INFILTRATOR", tasks: [] };
      if (players.length >= 5)
        assignments[shuffled[ptr++].id] = { role: "ASSASSIN", tasks: [] };
      if (players.length >= 4)
        assignments[shuffled[ptr++].id] = {
          role: "SEER",
          tasks: getRandomTasks(5),
        };
      if (players.length >= 5)
        assignments[shuffled[ptr++].id] = {
          role: "DOCTOR",
          tasks: getRandomTasks(5),
        };
      if (players.length >= 6)
        assignments[shuffled[ptr++].id] = {
          role: "SHERIFF",
          tasks: getRandomTasks(5),
        };
      if (players.length >= 7)
        assignments[shuffled[ptr++].id] = {
          role: "DETECTIVE",
          tasks: getRandomTasks(5),
        };
      while (ptr < players.length)
        assignments[shuffled[ptr++].id] = {
          role: "CREW",
          tasks: getRandomTasks(5),
        };

      roomChannelRef.current.send({
        type: "broadcast",
        event: "GAME_START",
        payload: { assignments },
      });
      setRoom((prev: InfiltratorRoom | null) =>
        prev
          ? {
              ...prev,
              status: "PLAYING",
              subPhase: "TASKS",
              phaseTimer: prev.settings.tasksTime,
            }
          : null
      );
      const myAssign = assignments[userId];
      if (myAssign)
        setMe((m) =>
          m ? { ...m, role: myAssign.role, tasks: myAssign.tasks } : null
        );
      setPhase("PLAYING");
    }
  };

  const handleKill = useCallback(
    (targetId: string) => {
      if (!roomRef.current || !meRef.current) return;
      roomChannelRef.current?.send({
        type: "broadcast",
        event: "KILL_ATTEMPT",
        payload: {
          killerId: userId,
          targetId,
          isAssassin: meRef.current.role === "ASSASSIN",
        },
      });
    },
    [userId]
  );

  const handleAction = useCallback(
    (action: string, payload?: unknown) => {
      if (action === "MOVE" && typeof payload === "string") {
        const newRoom = payload as RoomName;
        // Check refs for logging logic
        if (roomRef.current?.subPhase === "LIGHTS_OUT") {
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "MOVEMENT_LOG",
            payload: { playerId: userId, room: newRoom },
          });
        }
        setMe((prev) => (prev ? { ...prev, currentRoom: newRoom } : null));
      }
      if (action === "COMPLETE_TASK" && typeof payload === "string") {
        setMe((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === payload ? { ...t, completed: true } : t
            ),
          };
        });
      }
      if (action === "USE_ABILITY") {
        const currentMe = meRef.current;
        if (!currentMe || currentMe.hasUsedAbilityThisPhase) return;
        const targetId = payload as string;
        if (currentMe.role === "SEER") {
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "REVEAL_ROLE",
            payload: { targetId, seerId: userId },
          });
        } else if (currentMe.role === "DOCTOR") {
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "PROTECT_PLAYER",
            payload: { targetId, doctorId: userId },
          });
        } else if (
          (currentMe.role === "ASSASSIN" || currentMe.role === "SHERIFF") &&
          !currentMe.hasUsedOneTimeAbility
        ) {
          handleKill(targetId);
          setMe((m) => (m ? { ...m, hasUsedOneTimeAbility: true } : null));
        }
        setMe((m) => (m ? { ...m, hasUsedAbilityThisPhase: true } : null));
      }
      if (action === "KILL_VOTE") handleKill(payload as string);

      if (action === "CALL_MEETING") {
        const r = roomRef.current;
        const m = meRef.current;
        if (!r || r.status !== "PLAYING") return;

        // Check good team task completion
        const goodTeam = r.players.filter(
          (p) => !["INFILTRATOR", "ASSASSIN"].includes(p.role) && !p.isDead
        );
        const allTasksDone = goodTeam.every((p) =>
          p.tasks.every((t) => t.completed)
        );

        if (allTasksDone) {
          if (m?.isHost) {
            roomChannelRef.current?.send({
              type: "broadcast",
              event: "PHASE_CHANGE",
              payload: {
                subPhase: "MEETING",
                phaseTimer: r.settings.discussionTime,
              },
            });
            // Host creates meeting, handled by event
            setRoom((prev) =>
              prev
                ? {
                    ...prev,
                    status: "DISCUSSION",
                    subPhase: "TASKS",
                    phaseTimer: r.settings.discussionTime,
                  }
                : null
            );
          } else {
            roomChannelRef.current?.send({
              type: "broadcast",
              event: "START_MEETING",
              payload: {},
            });
          }
        }
      }

      if (action === "PASS_NOTE") {
        const { targetId, message } = payload as {
          targetId: string;
          message: string;
        };
        const currentRefRoom = roomRef.current;
        const currentRefMe = meRef.current;
        const currentRoomPlayers =
          currentRefRoom?.players.filter(
            (p) => p.currentRoom === currentRefMe?.currentRoom
          ).length || 1;
        const dropChance = currentRoomPlayers * 0.1;
        const isDropped = determineDrop(dropChance);

        roomChannelRef.current?.send({
          type: "broadcast",
          event: "NOTE_EVENT",
          payload: {
            senderId: userId,
            targetId,
            message,
            isDropped,
            roomName: currentRefMe?.currentRoom,
          },
        });
      }
    },
    [userId, handleKill]
  );

  return (
    <div className="w-full min-h-screen bg-nexus-dark text-white overflow-hidden">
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
            onLeave={handleLeave}
            username={username}
          />
        )}
        {phase === "PLAYING" && room && me && (
          <InfiltratorGameUI
            room={room}
            me={me}
            onAction={handleAction}
            notification={notification}
            onClearNotification={() => setNotification(null)}
          />
        )}
      </AnimatePresence>
      <div className="fixed bottom-6 left-6 z-50 flex gap-4">
        <button
          onClick={() => setShowLeaveConfirm(true)}
          className="px-4 py-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 rounded-xl transition-all font-black uppercase text-[10px] tracking-widest"
        >
          Leave
        </button>
      </div>
      <AnimatePresence>
        {hostLeft && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md">
            <div className="bg-nexus-dark border border-red-500/30 p-12 rounded-[2.5rem] text-center max-w-md">
              <h3 className="text-3xl font-black mb-4">Link Severed</h3>
              <button
                onClick={handleLeave}
                className="w-full py-4 bg-red-500 text-white font-black rounded-2xl"
              >
                Acknowledge
              </button>
            </div>
          </div>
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
            ? "Leaving will scuttle the ship for all crew members."
            : "Are you sure you want to return to orbit?"
        }
        confirmText="Acknowledge"
        onConfirm={handleLeave}
        onCancel={() => setShowLeaveConfirm(false)}
      />
    </div>
  );
}
