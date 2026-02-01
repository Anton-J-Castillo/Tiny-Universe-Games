"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth/AuthContext";
import InfiltratorLobby from "@/components/infiltrator/InfiltratorLobby";
import InfiltratorGameUI from "./InfiltratorGameUI";
import {
  InfiltratorPhase,
  InfiltratorPlayer,
  InfiltratorRoom,
  RoomName,
  InfiltratorTask,
  InfiltratorRole,
  ChatMessage,
  InfiltratorSettings,
  GameSubPhase,
  MovementLog,
} from "./types";
import { getRandomTasks } from "./tasks";
import ConfirmModal from "../common/ConfirmModal";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";

export default function InfiltratorGame() {
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [userId] = useState(
    () => user?.id || `guest-${Math.random().toString(36).substring(2, 9)}`,
  );

  const {
    room: dbRoom,
    players: dbPlayers,
    joinOrCreateRoom,
    leaveRoom,
    updateRoom,
    updateRoomState,
    setReady,
    setPlayerMetadata,
  } = useSupabaseGame<Partial<InfiltratorRoom>, Partial<InfiltratorPlayer>>(
    "infiltrator",
    userId,
    username,
  );

  // Fix type overlap issues and unexpected 'any'
  const room = useMemo<InfiltratorRoom | null>(() => {
    if (!dbRoom) return null;

    const state = (dbRoom.state || {}) as Record<string, unknown>;

    // Manual mapping to satisfy InfiltratorRoom requirements
    const baseRoomProps: InfiltratorRoom = {
      code: dbRoom.code,
      name: (state.name as string) || "Infiltrator Ship",
      hostId: dbRoom.host_id,
      status:
        (state.status as InfiltratorRoom["status"]) ||
        (dbRoom.status === "LOBBY" ? "LOBBY" : "PLAYING"),
      subPhase: (state.subPhase as GameSubPhase) || "TASKS",
      phaseTimer: (state.phaseTimer as number) || 0,
      playerCount: (dbPlayers || []).length,
      readyPlayers: (dbPlayers || [])
        .filter((p) => p.is_ready)
        .map((p) => p.user_id),
      totalTasks: (state.totalTasks as number) || 0,
      tasksNeeded: (state.tasksNeeded as number) || 0,
      isPrivate: (state.isPrivate as boolean) || false,
      settings: (state.settings as InfiltratorSettings) || {
        impostorCount: 1,
        discussionTime: 60,
        votingTime: 30,
        tasksTime: 90,
        lightsOutTime: 30,
      },
      movementLogs: (state.movementLogs as MovementLog[]) || [],
      messages: (state.messages as ChatMessage[]) || [],
      votes: (state.votes as Record<string, string>) || {},
      assignments:
        (state.assignments as Record<
          string,
          { role: InfiltratorRole; tasks: InfiltratorTask[] }
        >) || {},
      players: (dbPlayers || []).map((p) => {
        const assignment = ((state.assignments as Record<
          string,
          { role: InfiltratorRole; tasks: InfiltratorTask[] }
        >) || {})[p.user_id];
        return {
          id: p.user_id,
          username: p.username,
          isHost: p.is_host,
          role: assignment?.role || "CREW",
          tasks: assignment?.tasks || [],
          isDead: false,
          color: "#3B82F6",
          avatarId: 1,
          currentRoom: "Bridge",
          hasUsedAbilityThisPhase: false,
          hasUsedOneTimeAbility: false,
          ...(p.metadata as Record<string, unknown>),
        } as InfiltratorPlayer;
      }),
    };

    return baseRoomProps;
  }, [dbRoom, dbPlayers]);

  const me = useMemo(
    () => room?.players.find((p) => p.id === userId) || null,
    [room, userId],
  );

  // Fix cascading render and missing dependency
  const phase = useMemo<InfiltratorPhase>(() => {
    if (!dbRoom) return "HOME";
    if (dbRoom.status === "LOBBY") return "LOBBY";
    if (dbRoom.status === "PLAYING") {
      const state = (dbRoom.state || {}) as Record<string, unknown>;
      const stateStatus = state.status as string | undefined;
      if (
        stateStatus === "MEETING" ||
        stateStatus === "DISCUSSION" ||
        stateStatus === "VOTING"
      )
        return "MEETING";
      return "PLAYING";
    }
    if (dbRoom.status === "FINISHED") return "RESULT";
    return "HOME";
  }, [dbRoom]);

  const [availableRooms, setAvailableRooms] = useState<InfiltratorRoom[]>([]);
  useEffect(() => {
    if (phase !== "HOME") return;

    const fetchPublicRooms = async () => {
      const { data } = await supabase
        .from("game_rooms")
        .select("*")
        .eq("game_type", "infiltrator")
        .eq("status", "LOBBY")
        .limit(20);

      if (data) {
        const rooms: InfiltratorRoom[] = (
          data as Array<{
            code: string;
            host_id: string;
            state: Record<string, unknown>;
          }>
        ).map((d) => ({
          code: d.code,
          name: (d.state?.name as string) || "Infiltrator Ship",
          hostId: d.host_id,
          status: "LOBBY",
          subPhase: "TASKS",
          playerCount: 0, // Will be updated by lobby if needed or just shown as is
          readyPlayers: [],
          totalTasks: 0,
          tasksNeeded: 0,
          isPrivate: (d.state?.isPrivate as boolean) || false,
          settings: d.state?.settings as InfiltratorSettings,
          phaseTimer: (d.state?.phaseTimer as number) || 0,
          movementLogs: [],
          messages: [],
          votes: {},
          assignments: {},
          players: [],
        }));
        setAvailableRooms(rooms);
      }
    };

    fetchPublicRooms();
    const interval = setInterval(fetchPublicRooms, 10000);
    return () => clearInterval(interval);
  }, [phase]);

  // AUTO-EXIT: Return to hub if room becomes underpopulated mid-game
  useEffect(() => {
    if (
      room &&
      phase !== "HOME" &&
      phase !== "LOBBY" &&
      room.players.length < 2
    ) {
      console.log(
        "[Infiltrator] Opponent left. Waiting 5s grace period before exit...",
      );
      const timer = setTimeout(() => {
        if (room.players.length < 2) {
          console.log("[Infiltrator] Grace period expired. Returning to hub.");
          leaveRoom();
        } else {
          console.log("[Infiltrator] Connection restored. Aborting exit.");
        }
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [room, phase, leaveRoom]);

  const triggerCreateRoom = async (name: string, isPrivate: boolean) => {
    const code = Math.random().toString(36).substring(2, 7).toUpperCase();
    await joinOrCreateRoom(code);
    await updateRoomState({
      name,
      isPrivate,
      status: "LOBBY",
      settings: {
        impostorCount: 1,
        discussionTime: 60,
        votingTime: 30,
        tasksTime: 90,
        lightsOutTime: 30,
      },
    });
  };

  const triggerJoinRoom = async (code: string) => {
    await joinOrCreateRoom(code);
  };

  const startGame = async () => {
    if (!room || !me?.isHost) return;

    const players = room.players;
    const shuffled = [...players].sort(() => Math.random() - 0.5);
    const assignments: Record<
      string,
      { role: InfiltratorRole; tasks: InfiltratorTask[] }
    > = {};

    const infiltratorCount = Math.max(1, Math.floor(players.length / 5));

    shuffled.forEach((p, i) => {
      const role: InfiltratorRole =
        i < infiltratorCount ? "INFILTRATOR" : "CREW";
      const tasks = role === "CREW" ? getRandomTasks(5) : [];
      assignments[p.id] = { role, tasks };
    });

    await updateRoom({
      status: "PLAYING",
      state: {
        assignments,
        status: "PLAYING",
        totalTasks: players.length * 5,
        tasksNeeded: Math.floor(players.length * 4),
      },
    });
  };

  const handleAction = useCallback(
    async (action: string, payload?: unknown) => {
      if (!room || !me) return;

      if (action === "MOVE") {
        const newRoom = payload as RoomName;
        await setPlayerMetadata({ currentRoom: newRoom });
      }

      if (action === "COMPLETE_TASK") {
        const taskId = payload as string;
        const newTasks = me.tasks.map((t) =>
          t.id === taskId ? { ...t, completed: true } : t,
        );
        await setPlayerMetadata({ tasks: newTasks });
      }

      if (action === "SEND_MESSAGE") {
        const msg: ChatMessage = {
          id: Math.random().toString(),
          senderId: userId,
          senderName: username,
          text: payload as string,
          timestamp: new Date().toISOString(),
        };
        const currentMessages = room.messages || [];
        await updateRoomState({
          messages: [...currentMessages, msg],
        });
      }

      if (action === "READY_TO_START") {
        await setReady(true);
      }
    },
    [room, me, userId, username, setPlayerMetadata, updateRoomState, setReady],
  );

  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  return (
    <div className="dark w-full min-h-screen bg-background text-foreground overflow-hidden">
      <AnimatePresence mode="wait">
        {phase === "HOME" && (
          <InfiltratorLobby
            key="home"
            mode="HOME"
            onCreate={triggerCreateRoom}
            onJoin={triggerJoinRoom}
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
            onLeave={leaveRoom}
            onSettings={() => {}}
            onReady={setReady}
            username={username}
          />
        )}
        {(phase === "PLAYING" || phase === "MEETING") && room && me && (
          <InfiltratorGameUI
            room={room}
            me={me}
            onAction={handleAction}
            notification={null}
            onClearNotification={() => {}}
            onLeaveRequest={() => setShowLeaveConfirm(true)}
          />
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={showLeaveConfirm}
        title="Abort Mission?"
        message={
          me?.isHost ? "Leaving will scuttle the ship." : "Are you sure?"
        }
        confirmText="Acknowledge"
        onConfirm={leaveRoom}
        onCancel={() => setShowLeaveConfirm(false)}
      />
    </div>
  );
}
