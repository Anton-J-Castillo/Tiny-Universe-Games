"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth/AuthContext";
import ReconnectModal from "../common/ReconnectModal";
import ConfirmModal from "../common/ConfirmModal";
import { useRouter } from "next/navigation";
import DrawingCanvas, { DrawPath } from "../draw-it/DrawingCanvas";
import { DRAW_WORDS, DrawWord } from "@/lib/draw-it/words";

// --- TYPES ---
type GamePhase = "HOME" | "LOBBY" | "ASSIGN_WORDS" | "PLAYING" | "RESULT";
type StepType = "WORD" | "DRAW" | "GUESS";

interface ChainStep {
  type: StepType;
  content: string | DrawPath; // Word or Drawing Path
  author: string;
}

interface Chain {
  owner: string; // The person whose word started this chain
  steps: ChainStep[];
}

interface Player {
  username: string;
  isHost: boolean;
  ready: boolean;
}

interface Room {
  id: string;
  name: string; // Add comfortable name
  host: string;
  players: Player[];
  status: "LOBBY" | "PLAYING";
  round: number;
}

export default function TelephoneGame() {
  const { user } = useAuth();
  const router = useRouter();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  // State
  const [phase, setPhase] = useState<GamePhase>("HOME");
  const [room, setRoom] = useState<Room | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]); // For Lobby List
  const [chains, setChains] = useState<Record<string, Chain>>({});
  const [round, setRound] = useState(0);
  const [phraseInput, setPhraseInput] = useState("");
  const [drawing, setDrawing] = useState<DrawPath | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [wordChoices, setWordChoices] = useState<DrawWord[]>([]);

  // UI State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomNameInput, setRoomNameInput] = useState(`${username}'s Party`);
  const [hostLeft, setHostLeft] = useState(false);

  // Derived
  const isHost = room?.host === username;
  const players = room?.players || [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const channelRef = useRef<any>(null);
  const hasCheckedReconnect = useRef(false);

  // --- RECONNECT LOGIC ---
  const [rejoinData, setRejoinData] = useState<{
    roomId: string;
    isHost: boolean;
    timestamp: number;
  } | null>(null);

  useEffect(() => {
    if (phase !== "HOME" || hasCheckedReconnect.current) return;
    hasCheckedReconnect.current = true; // Mark as checked immediately

    const saved = localStorage.getItem("tel_gameState");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Date.now() - parsed.timestamp < 5 * 60 * 1000) {
          // Wrapped in timeout to prevent cascading render lint
          setTimeout(() => setRejoinData(parsed), 0);
        } else {
          localStorage.removeItem("tel_gameState");
        }
      } catch {
        localStorage.removeItem("tel_gameState");
      }
    }
  }, [phase]);

  const clearRejoin = () => {
    localStorage.removeItem("tel_gameState");
    setRejoinData(null);
  };

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (room && room.host === username) {
        const channel = supabase.channel(`tel-room-${room.id}`);
        channel.send({
          type: "broadcast",
          event: "HOST_LEFT",
        });
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [room, username]);

  useEffect(() => {
    if (room) {
      localStorage.setItem(
        "tel_gameState",
        JSON.stringify({
          roomId: room.id,
          isHost: room.host === username,
          timestamp: Date.now(),
        })
      );
    }
  }, [room, username]);

  const handleRejoin = () => {
    if (rejoinData) {
      joinChannel(rejoinData.roomId, rejoinData.isHost);
      setRejoinData(null);
    }
  };

  // --- LOBBY LISTENER (HOME SCREEN) ---
  useEffect(() => {
    if (phase !== "HOME") return;

    // Clear reconnect if we are HOME and not showing prompt (meaning we declined or finished)
    // Actually, explicit "Leave" should call clearRejoin.

    const channel = supabase.channel("tel-lobby");
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const activeRooms: Room[] = [];

        Object.values(state)
          .flat()
          .forEach((p) => {
            const presence = p as unknown as {
              isHosting?: boolean;
              room?: Room;
            };
            if (
              presence.isHosting &&
              presence.room &&
              presence.room.status === "LOBBY"
            ) {
              activeRooms.push(presence.room);
            }
          });

        // Remove duplicates just in case
        const unique = Array.from(
          new Map(activeRooms.map((r) => [r.id, r])).values()
        );
        setRooms(unique);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [phase]);

  // --- HOST TRACKING ---
  // If I am host, I must broadcast my room state to the lobby channel
  useEffect(() => {
    if (!room || !isHost) return;

    // We only track in lobby or playing, but primarily lobby for discovery
    const channel = supabase.channel("tel-lobby");
    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({
          username,
          isHosting: true,
          room: {
            ...room,
            players: [], // optimization: don't sync full player list to lobby presences if not needed
          },
        });
      }
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room, isHost, username]);

  // --- CONNECTION ---
  const joinChannel = async (roomId: string, initialIsHost = false) => {
    // Leave previous if any
    if (channelRef.current) supabase.removeChannel(channelRef.current);

    const channel = supabase.channel(`tel-${roomId}`, {
      config: { presence: { key: username } },
    });
    channelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const presences = Object.values(state).flat() as unknown as {
          username: string;
          isHost: boolean;
        }[];
        // De-duplicate by username
        const uniquePlayers = Array.from(
          new Map(presences.map((p) => [p.username, p])).values()
        );

        setRoom((prev) => {
          const players = uniquePlayers.map((p) => ({
            username: p.username,
            isHost: p.isHost,
            ready: false,
          }));

          if (prev) {
            return { ...prev, players };
          }

          // If we had no room state (e.g. refresh), try to recover from presence
          const hostPlayer = uniquePlayers.find((p) => p.isHost);
          return {
            id: roomId,
            name: hostPlayer
              ? `${hostPlayer.username}'s Party`
              : "Rejoined Room",
            host: hostPlayer?.username || "",
            players,
            status: "LOBBY", // Will be updated by broadcast if game is in progress
            round: 0,
          };
        });
      })
      .on("broadcast", { event: "START_GAME" }, ({ payload }) => {
        setPhase("ASSIGN_WORDS");
        setRound(0);
        setChains(payload.chains);
        setSubmitted(false);
      })
      .on("broadcast", { event: "HOST_LEFT" }, () => {
        setHostLeft(true);
        localStorage.removeItem("tel_gameState");
        alert("The host has closed the room.");
      })
      .on("broadcast", { event: "SUBMIT_STEP" }, ({ payload }) => {
        const { chainOwner, step, round: stepRound } = payload;
        setChains((prev) => {
          const newChains = { ...prev };
          if (!newChains[chainOwner])
            newChains[chainOwner] = { owner: chainOwner, steps: [] };
          newChains[chainOwner].steps[stepRound] = step;
          return newChains;
        });
      })
      .on("broadcast", { event: "NEXT_ROUND" }, ({ payload }) => {
        setRound(payload.round);
        setPhase(payload.phase || "PLAYING");

        if (payload.phase !== "RESULT") {
          setSubmitted(false);
          setPhraseInput("");
          setDrawing(null);
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          const amITrulyHost = initialIsHost || room?.host === username;
          await channel.track({ username, isHost: amITrulyHost });

          if (initialIsHost) {
            setRoom((prev) =>
              prev
                ? prev
                : {
                    id: roomId,
                    name: "Rejoined Room",
                    host: username,
                    players: [],
                    status: "LOBBY",
                    round: 0,
                  }
            );
          }
        }
      });
  };

  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  const confirmLeave = () => {
    if (phase === "HOME") return;
    setShowLeaveConfirm(true);
  };

  const leavePermanently = () => {
    if (room && room.host === username) {
      const channel = supabase.channel(`tel-room-${room.id}`);
      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.send({
            type: "broadcast",
            event: "HOST_LEFT",
          });
          supabase.removeChannel(channel);
        }
      });
    }
    localStorage.removeItem("tel_gameState");
    setPhase("HOME");
    setRoom(null);
    setShowLeaveConfirm(false);
  };

  const createRoom = async () => {
    // Generate unique ID without impure function in render
    const roomId = `TEL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const newRoom: Room = {
      id: roomId,
      name: roomNameInput,
      host: username,
      players: [{ username, isHost: true, ready: true }],
      status: "LOBBY",
      round: 0,
    };
    setRoom(newRoom);
    setPhase("LOBBY");
    setShowCreateModal(false);
    await joinChannel(roomId, true);
  };

  const joinRoom = async (roomToJoin: Room) => {
    setRoom(roomToJoin);
    setPhase("LOBBY");
    await joinChannel(roomToJoin.id);
  };

  const startGame = () => {
    if (!isHost || !room) return;
    const initialChains: Record<string, Chain> = {};
    players.forEach((p) => {
      initialChains[p.username] = { owner: p.username, steps: [] };
    });

    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "START_GAME",
        payload: { chains: initialChains },
      });
    }
  };

  // Game Logic (Round, Submit, etc)
  const getMyTargetChain = () => {
    if (!room || players.length === 0) return null;
    const myIndex = players.findIndex((p) => p.username === username);
    if (myIndex === -1) return null;

    const safeIndex =
      (((myIndex - round) % players.length) + players.length) % players.length;
    const targetOwner = players[safeIndex].username;

    return chains[targetOwner];
  };

  const submitStep = () => {
    const targetChain = getMyTargetChain();
    if (!targetChain || submitted) return;

    const stepType: StepType =
      round === 0 ? "WORD" : round % 2 !== 0 ? "DRAW" : "WORD";

    // Use phraseInput for initial assignment, input for guesses
    let content: string | DrawPath | null = null;

    if (phase === "ASSIGN_WORDS") {
      content = phraseInput;
    } else if (stepType === "WORD") {
      content = phraseInput;
    } else {
      content = drawing;
    }

    if (!content && stepType === "DRAW") {
      alert("Please draw something!");
      return;
    }
    if (!content && stepType === "WORD") {
      alert("Please enter something!");
      return;
    }

    const step: ChainStep = {
      type: stepType,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      content: content as any,
      author: username,
    };

    channelRef.current?.send({
      type: "broadcast",
      event: "SUBMIT_STEP",
      payload: { chainOwner: targetChain.owner, step, round },
    });

    setSubmitted(true);
  };

  // Host Round Management
  useEffect(() => {
    if (!isHost || phase === "HOME" || phase === "LOBBY" || phase === "RESULT")
      return;

    const allChains = Object.values(chains);
    if (allChains.length === 0) return;

    const allSubmitted = allChains.every((c) => c.steps[round]);

    if (allSubmitted) {
      if (round >= players.length - 1) {
        channelRef.current?.send({
          type: "broadcast",
          event: "NEXT_ROUND",
          payload: { round: round + 1, phase: "RESULT" },
        });
      } else {
        setTimeout(() => {
          channelRef.current?.send({
            type: "broadcast",
            event: "NEXT_ROUND",
            payload: { round: round + 1, phase: "PLAYING" },
          });
        }, 1000);
      }
    }
  }, [chains, round, isHost, phase, players.length]);

  // Removed duplicate declarations

  // --- RENDERING ---

  // 1. HOME SCREEN
  if (phase === "HOME") {
    return (
      <div className="flex flex-col gap-8 max-w-6xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-white italic tracking-tighter uppercase mb-2">
              Telestrations <span className="text-nexus-cyan">Online</span>
            </h1>
            <p className="text-gray-500 font-bold uppercase text-[10px] tracking-widest flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              {rooms.length} Rooms Active
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 bg-linear-to-r from-nexus-cyan to-nexus-blue rounded-xl font-black text-white hover:scale-105 transition-all shadow-lg text-sm"
          >
            CREATE ROOM
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="bg-white/5 border border-white/10 p-6 rounded-2xl hover:border-nexus-cyan/50 transition-all group"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-xl font-black text-white uppercase italic truncate">
                  {room.name || "Unknown Room"}
                </h3>
              </div>
              <div className="flex justify-between items-end">
                <div className="space-y-1">
                  <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest">
                    Host: {room.host}
                  </p>
                  <p className="text-nexus-cyan font-black text-sm">
                    {room.players ? room.players.length : 1} Players
                  </p>
                </div>
                <button
                  onClick={() => joinRoom(room)}
                  disabled={room.status === "PLAYING"}
                  className="px-4 py-2 bg-white/10 hover:bg-white text-gray-400 hover:text-black rounded-lg text-xs font-black transition-all uppercase"
                >
                  {room.status === "PLAYING" ? "In Progress" : "Join"}
                </button>
              </div>
            </div>
          ))}

          {rooms.length === 0 && (
            <div className="col-span-full py-20 bg-white/5 rounded-3xl border border-dashed border-white/10 flex flex-col items-center justify-center gap-4">
              <div className="text-4xl opacity-20 text-white">✏️</div>
              <p className="text-gray-500 font-bold uppercase tracking-widest text-sm">
                No active rooms. Create one to start!
              </p>
            </div>
          )}
        </div>

        <AnimatePresence>
          {showCreateModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-nexus-dark border border-white/10 p-8 rounded-[2rem] max-w-md w-full shadow-2xl"
              >
                <h2 className="text-3xl font-black text-white mb-6 uppercase italic">
                  Create Room
                </h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 ml-1">
                      Room Name
                    </label>
                    <input
                      type="text"
                      value={roomNameInput}
                      onChange={(e) => setRoomNameInput(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-bold focus:outline-none focus:border-nexus-cyan transition-all"
                    />
                  </div>

                  <div className="flex flex-col gap-3 pt-4">
                    <button
                      onClick={createRoom}
                      className="w-full py-4 bg-linear-to-r from-nexus-cyan to-nexus-blue text-white font-black rounded-xl hover:scale-105 transition-all uppercase shadow-lg"
                    >
                      Initialize Room
                    </button>
                    <button
                      onClick={() => setShowCreateModal(false)}
                      className="w-full py-3 bg-white/5 text-gray-400 font-bold rounded-xl border border-white/10 hover:bg-white/10 transition-all uppercase text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // 2. LOBBY SCREEN (WAITING)
  if (phase === "LOBBY") {
    return (
      <div className="flex flex-col gap-8 max-w-4xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center bg-white/5 p-8 rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden">
          <div className="relative z-10">
            <h2 className="text-3xl md:text-4xl font-black text-white italic uppercase tracking-tighter mb-1">
              {room?.name}
            </h2>
            <p className="text-gray-500 font-bold uppercase text-xs tracking-widest">
              Lobby • {players.length} Players • Code: {room?.id}
            </p>
          </div>
          {isHost && (
            <button
              onClick={startGame}
              disabled={players.length < 2}
              className="relative z-10 px-8 py-4 bg-white text-black font-black rounded-2xl hover:scale-105 transition-all shadow-xl disabled:opacity-50 uppercase italic"
            >
              Start Game
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">
              Connected Players
            </h3>
            <div className="bg-white/5 border border-white/10 rounded-3xl p-4 space-y-2">
              {players.map((p) => (
                <div
                  key={p.username}
                  className="flex justify-between items-center bg-white/5 p-4 rounded-xl border border-white/5"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-linear-to-br from-nexus-cyan to-nexus-blue flex items-center justify-center font-black text-white uppercase italic">
                      {p.username[0]}
                    </div>
                    <div>
                      <span className="font-bold text-white">{p.username}</span>
                      {p.isHost && (
                        <span className="ml-2 text-[8px] bg-white/10 text-nexus-cyan px-2 py-0.5 rounded-full uppercase font-black">
                          Host
                        </span>
                      )}
                    </div>
                  </div>
                  {p.username === username && (
                    <span className="text-[10px] text-gray-500 font-black uppercase tracking-tighter">
                      (YOU)
                    </span>
                  )}
                </div>
              ))}
              {/* Empty Slots visuals */}
              {players.length < 3 && (
                <div className="p-4 text-center text-gray-500 text-xs font-bold uppercase">
                  Waiting for more players...
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div className="bg-white/5 border border-white/10 rounded-3xl p-8 flex flex-col items-center justify-center text-center">
              <div className="text-4xl mb-4">🎨</div>
              <h4 className="text-white font-black italic uppercase mb-2">
                How it works
              </h4>
              <p className="text-gray-500 text-sm font-medium">
                1. Host starts the game.
                <br />
                2. Everyone writes a weird phrase.
                <br />
                3. Then draw your neighbor&apos;s phrase!
                <br />
                4. Guess what your neighbor drew!
                <br />
              </p>
            </div>
            <button
              onClick={confirmLeave}
              className="w-full py-4 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 hover:border-red-500 font-black rounded-2xl transition-all uppercase tracking-widest text-sm"
            >
              Leave Room
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. GAMEPLAY
  const targetChain = getMyTargetChain();
  const currentStep = targetChain?.steps[round - 1]; // Previous step to view

  return (
    <div className="min-h-screen bg-nexus-dark text-white font-sans selection:bg-nexus-cyan/30 flex flex-col items-center py-12 px-4">
      <h1 className="text-4xl md:text-6xl font-black italic uppercase tracking-tighter mb-8 bg-linear-to-br from-nexus-cyan to-nexus-blue bg-clip-text text-transparent drop-shadow-lg">
        Telestrations
      </h1>

      {(phase === "ASSIGN_WORDS" || phase === "PLAYING") && targetChain && (
        <div className="flex flex-col flex-1 items-center justify-center p-4">
          <div className="max-w-2xl w-full flex flex-col gap-6">
            {/* INSTRUCTION BUTTON */}
            <div className="absolute top-4 right-4 z-50">
              <button
                onClick={() => router.push("/instructions/telestrations")}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors flex items-center gap-2"
              >
                <span>📖</span>
                <span>How to Play</span>
              </button>
            </div>

            <div className="text-center mb-8">
              <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter mb-2">
                {phase === "ASSIGN_WORDS"
                  ? "Choose a Secret Word"
                  : currentStep?.type === "GUESS"
                  ? "What is this?"
                  : "Draw this!"}
              </h2>
              <p className="text-gray-400 font-medium">
                {phase === "ASSIGN_WORDS"
                  ? "Pick a word or type your own to start the chain!"
                  : currentStep?.type === "GUESS"
                  ? "Guess what the previous player drew"
                  : "Draw the word so the next player can guess it"}
              </p>
            </div>

            {/* ASSIGN WORDS PHASE - CHOICE UI */}
            {phase === "ASSIGN_WORDS" && (
              <div className="flex flex-col gap-6">
                {!submitted ? (
                  <>
                    <div className="grid grid-cols-3 gap-4">
                      {wordChoices.length === 0 && (
                        <button
                          onClick={() => {
                            const shuffled = [...DRAW_WORDS].sort(
                              () => Math.random() - 0.5
                            );
                            setWordChoices(shuffled.slice(0, 3));
                          }}
                          className="col-span-3 py-4 bg-nexus-blue/20 border border-nexus-blue/50 text-nexus-cyan rounded-xl font-bold uppercase hover:bg-nexus-blue/30 transition-all"
                        >
                          Reveal Word Choices
                        </button>
                      )}
                      {wordChoices.map((choice, i) => (
                        <button
                          key={i}
                          onClick={() => setPhraseInput(choice.word)}
                          className={`p-4 rounded-xl border border-white/10 font-bold text-lg uppercase transition-all hover:scale-105 ${
                            phraseInput === choice.word
                              ? "bg-nexus-green text-white border-nexus-green shadow-lg scale-105"
                              : "bg-white/5 text-gray-300 hover:bg-white/10"
                          }`}
                        >
                          {choice.word}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-white/10"></div>
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-nexus-dark px-2 text-gray-500 font-bold">
                          Or type your own
                        </span>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={phraseInput}
                      onChange={(e) => setPhraseInput(e.target.value)}
                      placeholder="Enter a secret word or phrase..."
                      className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-center text-2xl font-bold text-white placeholder:text-gray-600 focus:outline-none focus:border-nexus-cyan transition-all"
                      autoFocus
                    />

                    <button
                      onClick={submitStep}
                      disabled={!phraseInput.trim()}
                      className="w-full py-4 bg-linear-to-r from-nexus-green to-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black rounded-2xl shadow-lg hover:shadow-emerald-500/20 hover:scale-[1.02] transition-all uppercase tracking-widest text-lg"
                    >
                      Start Chain
                    </button>
                  </>
                ) : (
                  <div className="text-center p-8 bg-white/5 rounded-3xl border border-nexus-green/30 animate-pulse">
                    <div className="text-nexus-green font-bold text-xl mb-2">
                      Word Submitted!
                    </div>
                    <div className="text-gray-400">
                      Waiting for other players...
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PLAYING PHASE UI */}
            {phase === "PLAYING" && (
              <div className="bg-nexus-card border border-white/5 rounded-[2rem] p-8 shadow-2xl">
                {currentStep?.type === "GUESS" ? (
                  <div className="space-y-6">
                    <div className="flex justify-center mb-8 bg-white rounded-2xl overflow-hidden shadow-inner p-4 max-w-lg mx-auto">
                      <div className="pointer-events-none w-[400px] h-[300px]">
                        <DrawingCanvas
                          isDrawer={false}
                          remotePath={currentStep.content as DrawPath}
                        />
                      </div>
                    </div>

                    <input
                      value={phraseInput}
                      onChange={(e) => setPhraseInput(e.target.value)}
                      placeholder="What is this drawing?"
                      className="w-full bg-white/5 border border-white/10 rounded-2xl p-6 text-2xl text-center font-bold text-white focus:outline-none focus:border-nexus-cyan focus:bg-white/10 transition-all font-outfit"
                      autoFocus
                      disabled={submitted}
                    />
                  </div>
                ) : (
                  <div className="h-[600px]">
                    <DrawingCanvas
                      isDrawer={!submitted}
                      onDraw={(p) => setDrawing(p)}
                    />
                  </div>
                )}

                <div className="mt-8 flex justify-center">
                  {submitted ? (
                    <div className="animate-pulse text-nexus-cyan font-black uppercase tracking-widest">
                      Waiting for others...
                    </div>
                  ) : (
                    <button
                      onClick={submitStep}
                      className="px-12 py-4 bg-white text-nexus-dark font-black uppercase tracking-widest rounded-full hover:scale-105 transition-transform shadow-xl hover:bg-nexus-cyan"
                    >
                      Submit
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {phase === "RESULT" && (
        <div className="max-w-6xl w-full space-y-12">
          <h2 className="text-5xl font-black italic uppercase text-center mb-12">
            The Reveal
          </h2>
          <div className="flex overflow-x-auto gap-8 pb-12 snap-x">
            {Object.values(chains).map((chain) => (
              <div
                key={chain.owner}
                className="snap-center min-w-[400px] flex-1 bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4"
              >
                <div className="text-center font-black uppercase tracking-widest text-[#00ff9d] mb-4">
                  {chain.owner}&apos;s Chain
                </div>

                <div className="space-y-4">
                  {chain.steps.map((step, idx) => (
                    <div
                      key={idx}
                      className="bg-black/20 rounded-xl p-4 border border-white/5"
                    >
                      <div className="text-[10px] text-gray-500 font-bold uppercase mb-2 flex justify-between">
                        <span>{step.author}</span>
                        <span>{step.type}</span>
                      </div>
                      {step.type === "WORD" ? (
                        <div className="text-xl font-bold text-center">
                          &quot;{step.content as string}&quot;
                        </div>
                      ) : (
                        <div className="bg-white rounded-lg aspect-4/3 w-full overflow-hidden relative">
                          <div className="absolute inset-0 pointer-events-none transform scale-50 origin-top-left w-[200%] h-[200%]">
                            <DrawingCanvas
                              isDrawer={false}
                              remotePath={step.content as DrawPath}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-center gap-4">
            <button
              // Just reload to go to lobby
              onClick={() => window.location.reload()}
              className="px-8 py-3 bg-white/10 rounded-xl font-bold hover:bg-white/20 uppercase tracking-widest"
            >
              Back to Lobby
            </button>
          </div>
        </div>
      )}

      {/* FOOTER BUTTONS */}
      <div className="fixed bottom-6 left-6 z-50 flex gap-4">
        <button
          onClick={() => setShowLeaveConfirm(true)}
          className="px-4 py-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 rounded-xl transition-all font-black uppercase text-[10px] tracking-widest shadow-2xl backdrop-blur-md"
        >
          Leave
        </button>
        <button
          onClick={() => router.push("/instructions/telestrations")}
          className="px-4 py-2 bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all hover:scale-105 flex items-center gap-2 text-white shadow-2xl"
        >
          <span className="text-sm">📖</span>
          <span>How to Play</span>
        </button>
      </div>
      <ReconnectModal
        isOpen={!!rejoinData}
        gameName="Telestrations"
        roomCode={rejoinData?.roomId || ""}
        onConfirm={handleRejoin}
        onDecline={clearRejoin}
      />

      <ConfirmModal
        isOpen={showLeaveConfirm || hostLeft}
        title={hostLeft ? "Mission Terminated" : "Abandon Ship?"}
        message={
          hostLeft
            ? "The Commander has closed the room. Returning to headquarters."
            : isHost
            ? "As the Commander, leaving will scuttle the mission for all crew."
            : "Are you sure you want to return to orbit?"
        }
        confirmText={hostLeft ? "Acknowledge" : "Leave"}
        danger={isHost || hostLeft}
        onConfirm={
          hostLeft
            ? () => {
                setPhase("HOME");
                setRoom(null);
                setHostLeft(false);
              }
            : leavePermanently
        }
        onCancel={hostLeft ? undefined : () => setShowLeaveConfirm(false)}
      />
    </div>
  );
}
