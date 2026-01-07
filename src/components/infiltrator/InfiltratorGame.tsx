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
  ChatMessage,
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
    revealedRoles?: Record<string, InfiltratorRole>;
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
      const revealedRoles: Record<string, InfiltratorRole> = {};
      room.players.forEach((p) => {
        if (p.isRevealed) revealedRoles[p.id] = p.role;
      });

      localStorage.setItem(
        "infilt_gameState",
        JSON.stringify({
          roomCode: room.code,
          me,
          isHost: me.isHost,
          revealedRoles,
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
          discussionTime: 60,
          votingTime: 30,
          tasksTime: 90,
          lightsOutTime: 20,
        },
        movementLogs: [],
        totalTasks: 0,
        tasksNeeded: 0,
        readyPlayers: [],
        messages: [],
        votes: {},
      });
      setPhase("LOBBY");

      // If we are rejoining a game that was already PLAYING, we might have revealed roles
      if (rejoinData.revealedRoles) {
        setRoom((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            players: prev.players.map((p) =>
              rejoinData.revealedRoles?.[p.id]
                ? {
                    ...p,
                    role: rejoinData.revealedRoles[p.id],
                    isRevealed: true,
                  }
                : p
            ),
          };
        });
      }

      setRejoinData(null);
    }
  };

  // Prevent body scroll when game is active
  useEffect(() => {
    if (phase !== "HOME") {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [phase]);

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
              const enrichedRoom = {
                ...p.room,
                hostName: p.username,
              };
              activeRooms.push(enrichedRoom as unknown as InfiltratorRoom);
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
      // Create a minimized version of the room for lobby listing
      const minimizedRoom = {
        code: room.code,
        name: room.name,
        hostId: room.hostId,
        hostName: username,
        status: phase === "PLAYING" ? "PLAYING" : "LOBBY",
        playerCount: room.players.length,
        isPrivate: room.isPrivate,
        settings: room.settings,
      };

      await channel.track({
        username,
        isHosting: true,
        room: minimizedRoom,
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
      config: {
        presence: { key: userId },
        broadcast: { self: true },
      },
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
          // Check if host left (presence disappeared)
          if (prev && prev.hostId) {
            const hostStillPresent = activePlayers.some(
              (p) => p.id === prev.hostId
            );
            if (!hostStillPresent && !meRef.current?.isHost) {
              setHostLeft(true);
            }
          }

          const mergedPlayers = activePlayers.map((newP) => {
            const oldP = prev?.players.find((p) => p.id === newP.id);
            return {
              ...newP,
              isRevealed: oldP?.isRevealed || newP.isRevealed,
            };
          });

          if (!prev) {
            const hostPlayer = mergedPlayers.find((p) => p.isHost);
            return {
              code: room?.code || "",
              name: hostPlayer
                ? `${hostPlayer.username}'s Ship`
                : "Rejoined Ship",
              hostId: hostPlayer?.id || "",
              status: "LOBBY",
              subPhase: "TASKS",
              phaseTimer: 120,
              players: mergedPlayers,
              playerCount: mergedPlayers.length,
              isPrivate: false,
              settings: {
                impostorCount: 1,
                discussionTime: 60,
                votingTime: 30,
                tasksTime: 90,
                lightsOutTime: 20,
              },
              movementLogs: [],
              totalTasks: 0,
              tasksNeeded: 0,
              readyPlayers: [],
              messages: [],
              votes: {},
            };
          }
          return {
            ...prev,
            players: mergedPlayers,
            playerCount: mergedPlayers.length,
            readyPlayers: prev.readyPlayers || [],
            messages: prev.messages || [],
            votes: prev.votes || {},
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
        // CRITICAL: Update room.players with assigned roles so Seer can detect correctly
        setRoom((prev) => {
          if (!prev) return null;

          const myAssignment = payload.assignments?.[userId];
          const myRole = myAssignment?.role || "CREW";

          return {
            ...prev,
            status: "PLAYING",
            subPhase: "TASKS",
            phaseTimer: prev.settings.tasksTime,
            totalTasks: payload.totalTasks || 0,
            tasksNeeded: payload.tasksNeeded || 0,
            players: prev.players.map((p) => {
              const assignment = payload.assignments?.[p.id];
              if (!assignment) return p;

              // Security: Only store role if it's mine or a teammate's (Infiltrators/Assassins)
              const isMe = p.id === userId;
              const isTeammate =
                (myRole === "INFILTRATOR" || myRole === "ASSASSIN") &&
                (assignment.role === "INFILTRATOR" ||
                  assignment.role === "ASSASSIN");

              return {
                ...p,
                role: isMe || isTeammate ? assignment.role : "CREW", // Default to CREW for hidden roles
                tasks: assignment.tasks,
              };
            }),
          };
        });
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
        setRoom((prev: InfiltratorRoom | null) => {
          if (!prev) return null;
          let players = prev.players;
          if (payload.updatedPlayers) {
            players = payload.updatedPlayers;
          }
          if (payload.ejectedId) {
            players = players.map((p) =>
              p.id === payload.ejectedId ? { ...p, isDead: true } : p
            );
          }
          return {
            ...prev,
            subPhase: payload.subPhase,
            phaseTimer: payload.phaseTimer,
            status: payload.status || prev.status,
            players: players.map((p) => ({
              ...p,
              isWitchBlocked: false,
              protectedBy: undefined,
            })),
            votes: {},
          };
        });
        if (payload.status === "PLAYING") setPhase("PLAYING");
        if (payload.subPhase === "TASKS" && payload.updatedPlayers) {
          const myNewP = payload.updatedPlayers.find(
            (p: InfiltratorPlayer) => p.id === userId
          );
          if (myNewP) {
            setMe((m) => (m ? { ...m, tasks: myNewP.tasks } : null));
          }
        }
        setMe((prev: InfiltratorPlayer | null) =>
          prev
            ? {
                ...prev,
                hasUsedAbilityThisPhase: false,
                isWitchBlocked: false,
                spellTargetId: undefined,
              }
            : null
        );
      })
      .on("broadcast", { event: "SCAN_REQUEST" }, ({ payload }) => {
        const { targetId, seerId } = payload;
        const currentMe = meRef.current;
        if (targetId === userId && currentMe) {
          // If Witch Blocked, hide the role
          const revealedRole = currentMe.isWitchBlocked
            ? ("UNKNOWN" as InfiltratorRole)
            : currentMe.role;
          // I am the target, broadcast my role back
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "SCAN_RESPONSE",
            payload: { targetId, role: revealedRole, seerId },
          });
        }
      })
      .on("broadcast", { event: "SCAN_RESPONSE" }, ({ payload }) => {
        const { targetId, role, seerId } = payload;
        if (seerId === userId) {
          // I am the Seer who requested this scan
          setRoom((prev: InfiltratorRoom | null) => {
            if (!prev) return null;
            const target = prev.players.find((p) => p.id === targetId);
            if (target) {
              const message =
                role === "UNKNOWN"
                  ? `SCAN FAILED: Static Interference on ${target.username}`
                  : `SCAN COMPLETE: ${target.username} is ${role}`;
              setNotification({
                id: "scan-" + Math.random(),
                type: "SYSTEM",
                message,
                isDropped: false,
                senderId: "SYSTEM",
              });
            }
            return {
              ...prev,
              players: prev.players.map((p) =>
                p.id === targetId ? { ...p, role, isRevealed: true } : p
              ),
            };
          });
        }
      })
      .on("broadcast", { event: "PLAYER_READY" }, ({ payload }) => {
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                readyPlayers: Array.from(
                  new Set([...prev.readyPlayers, payload.playerId])
                ),
              }
            : null
        );
      })
      .on("broadcast", { event: "TASK_COMPLETED" }, ({ payload }) => {
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                tasksNeeded: (prev.tasksNeeded || 0) + 1,
                players: prev.players.map((p) =>
                  p.id === payload.playerId
                    ? {
                        ...p,
                        tasks: p.tasks.map((t) =>
                          t.id === payload.taskId
                            ? { ...t, completed: true }
                            : t
                        ),
                      }
                    : p
                ),
              }
            : null
        );
      })
      .on("broadcast", { event: "TIME_SYNC" }, ({ payload }) => {
        // Listen for hard sync from host
        setRoom((prev) =>
          prev ? { ...prev, phaseTimer: payload.phaseTimer } : null
        );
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
          const target = prev.players.find((p) => p.id === payload.targetId);
          // If Witch Blocked, protection fails
          if (target?.isWitchBlocked) return prev;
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
      .on("broadcast", { event: "WITCH_HEX" }, ({ payload }) => {
        const { targetId } = payload;
        setRoom((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            players: prev.players.map((p) =>
              p.id === targetId ? { ...p, isWitchBlocked: true } : p
            ),
          };
        });
        if (targetId === userId) {
          setMe((m) => (m ? { ...m, isWitchBlocked: true } : null));
        }
      })
      .on("broadcast", { event: "SHAMAN_SPELL" }, ({ payload }) => {
        const { shamanId, targetId } = payload;
        if (shamanId === userId) {
          setMe((m) => (m ? { ...m, spellTargetId: targetId } : null));
        }
      })
      .on("broadcast", { event: "GRAVE_MESSAGE" }, ({ payload }) => {
        const { senderId, targetId, text } = payload;
        if (userId === targetId) {
          setNotification({
            id: "grave-" + Math.random(),
            type: "NOTE",
            message: `Voice from the Grave: ${text}`,
            senderId,
          });
        }
      })
      .on("broadcast", { event: "KILL_ATTEMPT" }, ({ payload }) => {
        console.log("KILL_ATTEMPT broadcast received:", payload);
        setRoom((prev: InfiltratorRoom | null) => {
          if (!prev) return null;
          const victim = prev.players.find(
            (p: InfiltratorPlayer) => p.id === payload.targetId
          );
          const wasProtected = victim?.protectedBy && !payload.isAssassin;

          if (wasProtected) {
            console.log("Kill blocked by protection:", payload.targetId);
            return {
              ...prev,
              lastKillOutcome: {
                victimId: payload.targetId,
                wasProtected: true,
                killerId: payload.killerId,
              },
            };
          } else {
            console.log("Kill successful:", payload.targetId);
            if (payload.targetId === userId) {
              console.log("I am the victim. Setting isDead: true");
              setMe((m) => (m ? { ...m, isDead: true } : null));

              // Check if I was spelled
              const spells = prev.players.find(
                (p) => p.spellTargetId === userId
              );
              if (spells) {
                setNotification({
                  id: "spelled-" + Math.random(),
                  type: "SYSTEM",
                  message: "You feel a spiritual connection...",
                  isDropped: false,
                  senderId: "SYSTEM",
                });
              }
            }

            // Check if MY target died (Shaman logic)
            if (meRef.current?.spellTargetId === payload.targetId) {
              setNotification({
                id: "shaman-success-" + Math.random(),
                type: "SYSTEM",
                message: "Your spell has bonded with a soul in the void.",
                isDropped: false,
                senderId: "SYSTEM",
              });
            }

            setNotification({
              id: "kill-" + Math.random(),
              type: "SYSTEM",
              message: `Lifeform lost detected`,
              isDropped: false,
              senderId: "SYSTEM",
            });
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
      .on("broadcast", { event: "MEETING_START" }, () => {
        setPhase("MEETING");
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                status: "MEETING",
                phaseTimer: prev.settings.discussionTime || 60,
                messages: [],
                votes: {},
              }
            : null
        );
      })
      .on("broadcast", { event: "CHAT_MESSAGE" }, ({ payload }) => {
        setRoom((prev) =>
          prev ? { ...prev, messages: [...prev.messages, payload] } : null
        );
      })
      .on("broadcast", { event: "VOTE_CAST" }, ({ payload }) => {
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                votes: { ...prev.votes, [payload.voterId]: payload.targetId },
              }
            : null
        );
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED" && meRef.current) {
          // Sanitized version of 'me' for presence tracking (no role/private data)
          const publicMe = {
            ...meRef.current,
            role: undefined,
            tasks: undefined,
            isRevealed: undefined,
          };
          await channel.track({ player: publicMe });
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
      const publicMe = {
        ...me,
        role: undefined,
        tasks: undefined,
        isRevealed: undefined,
      };
      roomChannelRef.current.track({ player: publicMe });
    }
  }, [me]);

  // --- PHASE TIMER (ALL PLAYERS) ---
  // --- PHASE TIMER (ALL PLAYERS) ---
  useEffect(() => {
    // Run timer for everyone so UI updates smoothly
    if (phase !== "PLAYING") return;

    const tick = setInterval(() => {
      setRoom((prev: InfiltratorRoom | null) => {
        if (
          !prev ||
          (prev.status !== "PLAYING" && prev.status !== "MEETING") ||
          prev.readyPlayers.length < prev.players.length
        )
          return prev;

        const nextTimer = prev.phaseTimer - 1;

        // HOST handles phase changes and SYNC
        if (meRef.current?.isHost) {
          // Sync EVERY second to prevent drift (User requested fast sync)
          if (nextTimer > 0) {
            roomChannelRef.current?.send({
              type: "broadcast",
              event: "TIME_SYNC",
              payload: { phaseTimer: nextTimer },
            });
          }

          if (nextTimer <= 0) {
            // End of Meeting logic
            if (prev.status === "MEETING") {
              // 1. Calculate Results
              const voteCounts: Record<string, number> = {};
              Object.values(prev.votes).forEach((vId) => {
                if (vId) voteCounts[vId] = (voteCounts[vId] || 0) + 1;
              });

              let maxVotes = 0;
              let ejectedId: string | null = null;
              Object.entries(voteCounts).forEach(([pId, count]) => {
                if (count > maxVotes) {
                  maxVotes = count;
                  ejectedId = pId;
                } else if (count === maxVotes) {
                  ejectedId = null; // Tie
                }
              });

              // Check for Jester win
              if (ejectedId) {
                const victim = prev.players.find((p) => p.id === ejectedId);
                const allTasksDone =
                  victim?.tasks.every((t) => t.completed) &&
                  victim?.tasks.length > 0;
                if (victim?.role === "JESTER" && allTasksDone) {
                  const winMsg: ChatMessage = {
                    id: "jester-win-" + Math.random(),
                    senderId: "SYSTEM",
                    senderName: "SYSTEM",
                    text: "[SYSTEM] JESTER WIN - Ship sabotaged by the clown!",
                    timestamp: new Date().toISOString(),
                  };
                  roomChannelRef.current?.send({
                    type: "broadcast",
                    event: "GAME_OVER",
                    payload: { winningTeam: "JESTER", reason: "JESTER_VOTED" },
                  });
                  return {
                    ...prev,
                    status: "LOBBY",
                    votes: {},
                    messages: [...prev.messages, winMsg],
                  };
                }
              }

              roomChannelRef.current?.send({
                type: "broadcast",
                event: "PHASE_CHANGE",
                payload: {
                  subPhase: "TASKS",
                  phaseTimer: prev.settings.tasksTime,
                  ejectedId,
                  status: "PLAYING",
                },
              });
              return {
                ...prev,
                status: "PLAYING",
                subPhase: "TASKS",
                phaseTimer: prev.settings.tasksTime,
                votes: {},
                players: prev.players.map((p) =>
                  p.id === ejectedId ? { ...p, isDead: true } : p
                ),
              };
            }

            // Normal Phase Transition
            const nextSubPhase =
              prev.subPhase === "TASKS" ? "LIGHTS_OUT" : "TASKS";
            const nextTime =
              nextSubPhase === "TASKS"
                ? prev.settings.tasksTime
                : prev.settings.lightsOutTime;

            // Task Refresh Logic: If switching TO Tasks FROM Lights Out, give new tasks
            const updatedPlayers = prev.players.map((p) => {
              if (nextSubPhase === "TASKS" && !p.isDead) {
                return { ...p, tasks: getRandomTasks(5) };
              }
              return p;
            });

            roomChannelRef.current?.send({
              type: "broadcast",
              event: "PHASE_CHANGE",
              payload: {
                subPhase: nextSubPhase,
                phaseTimer: nextTime,
                updatedPlayers:
                  nextSubPhase === "TASKS" ? updatedPlayers : undefined,
              },
            });
            return {
              ...prev,
              subPhase: nextSubPhase,
              phaseTimer: nextTime,
              players: updatedPlayers,
            };
          }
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
      totalTasks: 0,
      tasksNeeded: 0,
      readyPlayers: [],
      isPrivate,
      settings: {
        impostorCount: 1,
        discussionTime: 60,
        votingTime: 30,
        tasksTime: 90,
        lightsOutTime: 30,
      },
      movementLogs: [],
      messages: [],
      votes: {},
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
      totalTasks: targetRoom?.totalTasks || 0,
      tasksNeeded: targetRoom?.tasksNeeded || 0,
      isPrivate: targetRoom?.isPrivate || false,
      settings: targetRoom?.settings || {
        impostorCount: 1,
        discussionTime: 60,
        votingTime: 30,
        tasksTime: 90,
        lightsOutTime: 30,
      },
      movementLogs: [],
      readyPlayers: [],
      messages: [],
      votes: {},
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

      const forcedRoles = room.settings.forcedRoles || {};
      const unassignedPlayers = shuffled.filter((p) => !forcedRoles[p.id]);

      // 1. Assign Forced Roles
      Object.entries(forcedRoles).forEach(([pId, role]) => {
        // Ensure player is still in room
        if (players.find((p) => p.id === pId)) {
          assignments[pId] = { role, tasks: [] }; // Tasks will be added if needed below or we just default empty and add later?
          // Actually, some roles need tasks.
          if (
            ["SEER", "DOCTOR", "SHERIFF", "DETECTIVE", "CREW"].includes(role)
          ) {
            assignments[pId].tasks = getRandomTasks(5);
          }
        }
      });

      // 2. Assign Remaining Roles
      let ptr = 0;

      // Calculate remaining counts needed
      const totalPlayers = players.length;
      // Base counts
      let neededInfiltrators = Math.max(1, Math.floor(totalPlayers / 5));
      let neededAssassins = totalPlayers >= 5 ? 1 : 0;
      let neededSeers = totalPlayers >= 4 ? 1 : 0;
      let neededDoctors = totalPlayers >= 5 ? 1 : 0;
      let neededSheriffs = totalPlayers >= 6 ? 1 : 0;
      let neededDetectives = totalPlayers >= 7 ? 1 : 0;
      let neededShaman = totalPlayers >= 6 ? 1 : 0;
      let neededWitch = totalPlayers >= 7 ? 1 : 0;
      let neededJester = totalPlayers >= 8 ? 1 : 0;

      // Subtract forced roles from needed counts
      Object.values(forcedRoles).forEach((role) => {
        if (role === "INFILTRATOR") neededInfiltrators--;
        if (role === "ASSASSIN") neededAssassins--;
        if (role === "SEER") neededSeers--;
        if (role === "DOCTOR") neededDoctors--;
        if (role === "SHERIFF") neededSheriffs--;
        if (role === "DETECTIVE") neededDetectives--;
        if (role === "SHAMAN") neededShaman--;
        if (role === "WITCH") neededWitch--;
        if (role === "JESTER") neededJester--;
      });

      // Fill remaining slots
      while (ptr < unassignedPlayers.length) {
        const pId = unassignedPlayers[ptr++].id;

        if (neededInfiltrators > 0) {
          assignments[pId] = { role: "INFILTRATOR", tasks: [] };
          neededInfiltrators--;
        } else if (neededAssassins > 0) {
          assignments[pId] = { role: "ASSASSIN", tasks: [] };
          neededAssassins--;
        } else if (neededSeers > 0) {
          assignments[pId] = { role: "SEER", tasks: getRandomTasks(5) };
          neededSeers--;
        } else if (neededDoctors > 0) {
          assignments[pId] = { role: "DOCTOR", tasks: getRandomTasks(5) };
          neededDoctors--;
        } else if (neededSheriffs > 0) {
          assignments[pId] = { role: "SHERIFF", tasks: getRandomTasks(5) };
          neededSheriffs--;
        } else if (neededDetectives > 0) {
          assignments[pId] = { role: "DETECTIVE", tasks: getRandomTasks(5) };
          neededDetectives--;
        } else if (neededShaman > 0) {
          assignments[pId] = { role: "SHAMAN", tasks: getRandomTasks(5) };
          neededShaman--;
        } else if (neededWitch > 0) {
          assignments[pId] = { role: "WITCH", tasks: [] };
          neededWitch--;
        } else if (neededJester > 0) {
          assignments[pId] = { role: "JESTER", tasks: getRandomTasks(5) };
          neededJester--;
        } else {
          assignments[pId] = { role: "CREW", tasks: getRandomTasks(5) };
        }
      }

      // Calculate Task Requirements
      // Total potential tasks from GOOD roles only
      let totalTasks = 0;
      Object.entries(assignments).forEach(([, data]) => {
        if (!["INFILTRATOR", "ASSASSIN", "JESTER"].includes(data.role)) {
          totalTasks += data.tasks.length;
        }
      });

      // Threshold: Total - Count (Allow 1 skip per person roughly, or stricter?)
      // User said "number determined by number of players".
      // Let's set it to Total - (GoodPlayerCount). Ensuring nearly complete but not 100%.
      // Actually, if a player disconnects, we might be stuck.
      // Let's make it 80% to be safe and "relaxed".
      const tasksNeeded = Math.max(1, Math.floor(totalTasks * 0.85));

      roomChannelRef.current.send({
        type: "broadcast",
        event: "GAME_START",
        payload: { assignments, totalTasks, tasksNeeded },
      });
      setRoom((prev: InfiltratorRoom | null) =>
        prev
          ? {
              ...prev,
              status: "PLAYING",
              subPhase: "TASKS",
              phaseTimer: prev.settings.tasksTime,
              totalTasks,
              tasksNeeded,
              readyPlayers: [],
              messages: [],
              votes: {},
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

  const handleSettingsChange = (newSettings: {
    forcedRoles: Record<string, InfiltratorRole>;
  }) => {
    setRoom((prev) =>
      prev
        ? {
            ...prev,
            settings: {
              ...prev.settings,
              forcedRoles: newSettings.forcedRoles,
            },
          }
        : null
    );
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
        roomChannelRef.current?.send({
          type: "broadcast",
          event: "TASK_COMPLETED",
          payload: { playerId: userId, taskId: payload },
        });
      }
      if (action === "USE_ABILITY") {
        console.log(
          "USE_ABILITY action triggered in InfiltratorGame.tsx",
          payload
        );
        const currentMe = meRef.current;
        if (!currentMe || currentMe.hasUsedAbilityThisPhase) {
          console.log("Ability usage blocked: Already used or me not found");
          return;
        }
        const targetId = payload as string;
        if (currentMe.role === "SEER") {
          console.log("Seer broadcasting scan request for target:", targetId);
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "SCAN_REQUEST",
            payload: { targetId, seerId: userId },
          });
          // Note: Wait for SCAN_RESPONSE to update UI
        } else if (currentMe.role === "WITCH") {
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "WITCH_HEX",
            payload: { targetId },
          });
        } else if (currentMe.role === "SHAMAN") {
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "SHAMAN_SPELL",
            payload: { shamanId: userId, targetId },
          });
        } else if (currentMe.role === "DOCTOR") {
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "PROTECT_PLAYER",
            payload: { targetId, doctorId: userId },
          });
        } else if (
          (currentMe.role === "ASSASSIN" ||
            currentMe.role === "SHERIFF" ||
            currentMe.role === "INFILTRATOR") &&
          !currentMe.hasUsedOneTimeAbility
        ) {
          handleKill(targetId);
          setMe((m) => (m ? { ...m, hasUsedOneTimeAbility: true } : null));
        }
        setMe((m) => (m ? { ...m, hasUsedAbilityThisPhase: true } : null));
      }
      if (action === "KILL_VOTE" && typeof payload === "string") {
        console.log("KILL_VOTE action (Infiltrator Kill) triggered", payload);
        const currentMe = meRef.current;
        if (!currentMe || currentMe.isDead) return;
        handleKill(payload);
      }
      if (action === "START_MEETING") {
        console.log("START_MEETING action triggered");
        roomChannelRef.current?.send({
          type: "broadcast",
          event: "MEETING_START",
        });
      }
      if (action === "SEND_MESSAGE" && typeof payload === "string") {
        const msg: ChatMessage = {
          id: Math.random().toString(),
          senderId: userId,
          senderName: username,
          text: payload,
          timestamp: new Date().toISOString(),
        };
        roomChannelRef.current?.send({
          type: "broadcast",
          event: "CHAT_MESSAGE",
          payload: msg,
        });
      }
      if (action === "CAST_VOTE" && typeof payload === "string") {
        roomChannelRef.current?.send({
          type: "broadcast",
          event: "VOTE_CAST",
          payload: { voterId: userId, targetId: payload },
        });
      }
      if (action === "READY_TO_START") {
        roomChannelRef.current?.send({
          type: "broadcast",
          event: "PLAYER_READY",
          payload: { playerId: userId },
        });
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                readyPlayers: Array.from(
                  new Set([...prev.readyPlayers, userId])
                ),
              }
            : null
        );
      }
      if (action === "WASTE_ABILITY") {
        setMe((m) => (m ? { ...m, hasUsedAbilityThisPhase: true } : null));
      }
      if (action === "SHAMAN_MESSAGE") {
        const { targetId, text } = payload as {
          targetId: string;
          text: string;
        };
        roomChannelRef.current?.send({
          type: "broadcast",
          event: "GRAVE_MESSAGE",
          payload: { senderId: userId, targetId, text },
        });
      }

      if (action === "CALL_MEETING") {
        const r = roomRef.current;
        if (!r || r.status !== "PLAYING") return;

        // Check good team task completion
        // Count total completed tasks from ALL crew (alive or dead)
        const totalCompleted = r.players.reduce((acc, p) => {
          if (["INFILTRATOR", "ASSASSIN"].includes(p.role)) return acc;
          return acc + p.tasks.filter((t) => t.completed).length;
        }, 0);

        const needed = r.tasksNeeded || 1; // Safe fallback

        if (totalCompleted >= needed) {
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "MEETING_START",
          });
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
    [userId, handleKill, username]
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
            onSettings={handleSettingsChange}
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
            onLeaveRequest={() => setShowLeaveConfirm(true)}
          />
        )}
      </AnimatePresence>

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
      <ReconnectModal
        isOpen={!!rejoinData}
        gameName="Infiltrator"
        roomCode={rejoinData?.roomCode || ""}
        onConfirm={handleRejoin}
        onDecline={clearRejoin}
      />
    </div>
  );
}
