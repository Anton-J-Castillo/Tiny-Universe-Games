"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { RealtimeChannel } from "@supabase/supabase-js";
import { useAuth } from "@/components/auth/AuthContext";
import { useRouter } from "next/navigation";
import DrawingCanvas from "./DrawingCanvas";
import { DRAW_WORDS, DrawWord } from "@/lib/draw-it/words";
import ReconnectModal from "../common/ReconnectModal";
import ConfirmModal from "../common/ConfirmModal";

type GamePhase = "HOME" | "LOBBY" | "PLAYING" | "RESULT";

interface Player {
  username: string;
  score: number;
  isHost: boolean;
}

interface DrawPath {
  points: { x: number; y: number }[];
  color: string;
  width: number;
  tool: "pencil" | "marker" | "eraser" | "bucket";
}

interface PresenceState {
  username: string;
  isHosting?: boolean;
  room?: Room;
  score?: number;
}

interface Room {
  id: string;
  name: string;
  playerCount: number;
  isPrivate: boolean;
  host: string;
  status: "LOBBY" | "PLAYING";
}

export default function DrawItGame() {
  const { user } = useAuth();
  const router = useRouter();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [phase, setPhase] = useState<GamePhase>("HOME");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);

  // Game State
  const [drawer, setDrawer] = useState<string | null>(null);
  const [currentWord, setCurrentWord] = useState<DrawWord | null>(null);
  const [remotePath, setRemotePath] = useState<DrawPath | null>(null);
  const [clearTrigger, setClearTrigger] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [guesses, setGuesses] = useState<
    { u: string; t: string; c: boolean }[]
  >([]);
  const [myGuess, setMyGuess] = useState("");
  const [score, setScore] = useState(0);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomName, setRoomName] = useState(`${username}'s Room`);
  const [roomPass, setRoomPass] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [hostLeft, setHostLeft] = useState(false);
  const [previousWord, setPreviousWord] = useState<string | null>(null);
  const [wordChoices, setWordChoices] = useState<DrawWord[]>([]);

  // --- RECONNECT LOGIC ---
  const [showReconnect, setShowReconnect] = useState(false);
  const [rejoinData, setRejoinData] = useState<{
    currentRoom: Room;
    phase: GamePhase;
    score: number;
    isHost: boolean;
    username: string;
    drawer: string | null;
    currentWord: DrawWord | null;
    timeLeft: number;
  } | null>(null);
  const hasCheckedReconnect = useRef(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      phase !== "HOME" ||
      hasCheckedReconnect.current
    )
      return;

    hasCheckedReconnect.current = true; // Mark as checked immediately
    const savedState = localStorage.getItem("draw-it-state");
    if (savedState) {
      try {
        const parsed = JSON.parse(savedState);
        if (user && parsed.username === username) {
          setTimeout(() => {
            setRejoinData(parsed);
            setShowReconnect(true);
          }, 0);
        }
      } catch {
        localStorage.removeItem("draw-it-state");
      }
    }
  }, [user, username, phase]);

  const handleReconnect = () => {
    if (rejoinData) {
      setCurrentRoom(rejoinData.currentRoom);
      setPhase(rejoinData.phase);
      setScore(rejoinData.score);
      // Recover game state for all players to avoid "empty" lobby
      if (rejoinData.drawer) setDrawer(rejoinData.drawer);
      if (rejoinData.currentWord) setCurrentWord(rejoinData.currentWord);
      if (rejoinData.timeLeft) setTimeLeft(rejoinData.timeLeft);

      setShowReconnect(false);
      setRejoinData(null);
    }
  };

  const declineReconnect = () => {
    localStorage.removeItem("draw-it-state");
    setShowReconnect(false);
    setRejoinData(null);
  };

  useEffect(() => {
    if (currentRoom && user) {
      localStorage.setItem(
        "draw-it-state",
        JSON.stringify({
          username,
          currentRoom,
          phase,
          score,
          isHost: currentRoom.host === username,
          drawer,
          currentWord,
          timeLeft,
        })
      );
    } else {
      localStorage.removeItem("draw-it-state");
    }
  }, [
    currentRoom,
    phase,
    score,
    drawer,
    currentWord,
    timeLeft,
    username,
    user,
  ]);

  const supabaseMissing = !process.env.NEXT_PUBLIC_SUPABASE_URL;
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);

  // --- ROOM LIST / LOBBY SYNC ---
  useEffect(() => {
    if (supabaseMissing || phase !== "HOME") return;

    const channel = supabase.channel("draw-it-lobby");
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const activeRooms: Room[] = [];

        Object.entries(state).forEach(([, presence]) => {
          (presence as unknown as PresenceState[]).forEach((p) => {
            if (p.isHosting && p.room && p.room.status === "LOBBY") {
              activeRooms.push(p.room);
            }
          });
        });
        setRooms(activeRooms);
      })
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [supabaseMissing, phase]);

  // --- TRACK MYSELF AS HOST IF APPLICABLE ---
  useEffect(() => {
    const isMeHost = players.find((p) => p.username === username)?.isHost;
    if (supabaseMissing || !currentRoom || !isMeHost) return;

    const channel = supabase.channel("draw-it-lobby");
    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({
          username,
          isHosting: true,
          room: {
            ...currentRoom,
            playerCount: players.length,
            status: phase === "PLAYING" ? "PLAYING" : "LOBBY",
          },
        });
      }
    });

    return () => {
      channel.unsubscribe();
    };
  }, [supabaseMissing, currentRoom, players, phase, username]);

  // --- ROOM REALTIME ---
  useEffect(() => {
    if (supabaseMissing || !currentRoom) return;

    const channel = supabase.channel(`draw-it-room-${currentRoom.id}`, {
      config: { presence: { key: username } },
    });
    roomChannelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const pList: Player[] = Object.entries(state).map(([key, presence]) => {
          const p = presence[0] as unknown as PresenceState;
          return {
            username: key,
            score: p?.score || 0,
            isHost: currentRoom ? key === currentRoom.host : false,
          };
        });
        setPlayers(pList.sort((a, b) => b.score - a.score));
      })
      .on("broadcast", { event: "game_start" }, () => {
        setPhase("PLAYING");
        setHostLeft(false);
      })
      .on("broadcast", { event: "draw" }, ({ payload }) => {
        if (payload.points.length === 0) {
          setClearTrigger((prev) => prev + 1);
        } else {
          setRemotePath(payload);
        }
      })
      .on("broadcast", { event: "guess" }, ({ payload }) => {
        setGuesses((prev) => [...prev, payload]);
      })
      .on("broadcast", { event: "word_reveal" }, ({ payload }) => {
        setPreviousWord(payload.word);
      })
      .on("broadcast", { event: "word_choices" }, ({ payload }) => {
        setDrawer(payload.drawer);
        setWordChoices(payload.choices);
        setCurrentWord(null);
        setPhase("PLAYING");
        setTimeLeft(60);
        setGuesses([]);
        setClearTrigger((prev) => prev + 1);
        setPreviousWord(null);
      })
      .on("broadcast", { event: "word_selected" }, ({ payload }) => {
        setCurrentWord(payload.word);
        setWordChoices([]);
      })
      .on("broadcast", { event: "next_turn" }, ({ payload }) => {
        setDrawer(payload.drawer);
        setCurrentWord(payload.word);
        setPhase("PLAYING");
        setTimeLeft(payload.time);
        setGuesses([]);
        setClearTrigger((prev) => prev + 1);
        setPreviousWord(null); // Clear previous word when new turn starts
      })
      .on("broadcast", { event: "host_left" }, () => {
        setHostLeft(true);
        localStorage.removeItem("draw-it-state");
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ username, score });
        }
      });

    return () => {
      channel.unsubscribe();
      roomChannelRef.current = null;
    };
  }, [supabaseMissing, currentRoom, phase, username, score]);

  // --- HOST CALCULATED ---
  const isHost = currentRoom?.host === username;

  // --- CLEANUP ON UNMOUNT/PAGE LEAVE ---
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isHost && currentRoom && roomChannelRef.current) {
        roomChannelRef.current.send({
          type: "broadcast",
          event: "host_left",
        });
        localStorage.removeItem("draw-it-state");
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);

      // On unmount (navigation)
      if (isHost && currentRoom && roomChannelRef.current) {
        roomChannelRef.current.send({
          type: "broadcast",
          event: "host_left",
        });
        localStorage.removeItem("draw-it-state");
      } else if (phase === "HOME") {
        localStorage.removeItem("draw-it-state");
      }
    };
  }, [isHost, currentRoom, username, phase]);

  // --- HOST GAME LOOP ---
  const startNextTurn = useCallback(() => {
    if (!isHost || !currentRoom) return;

    // Save previous word for reveal
    const prevWord = currentWord?.word || null;

    // Sequential rotation
    const sortedPlayers = [...players].sort((a, b) =>
      a.username.localeCompare(b.username)
    );
    if (sortedPlayers.length === 0) return;

    let nextIndex = 0;
    if (drawer) {
      const currentIndex = sortedPlayers.findIndex(
        (p) => p.username === drawer
      );
      nextIndex = (currentIndex + 1) % sortedPlayers.length;
    }
    const nextDrawer = sortedPlayers[nextIndex].username;
    const word = DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)];

    if (roomChannelRef.current) {
      // Broadcast word reveal first
      if (prevWord) {
        roomChannelRef.current.send({
          type: "broadcast",
          event: "word_reveal",
          payload: { word: prevWord },
        });
      }

      // Then start next turn
      setTimeout(
        () => {
          roomChannelRef.current?.send({
            type: "broadcast",
            event: "next_turn",
            payload: { drawer: nextDrawer, word, time: 60 },
          });

          // Update locally for host immediately
          setDrawer(nextDrawer);
          setCurrentWord(word);
          setPhase("PLAYING");
          setTimeLeft(60);
          setGuesses([]);
          setClearTrigger((prev) => prev + 1);
          setPreviousWord(null); // Clear after showing
        },
        prevWord ? 3000 : 0
      ); // Show word for 3 seconds
    }
  }, [isHost, currentRoom, players, drawer, currentWord]);

  const selectWord = (word: DrawWord) => {
    if (drawer !== username || !roomChannelRef.current) return;

    setCurrentWord(word);
    setWordChoices([]);

    // Broadcast selected word to all players
    roomChannelRef.current.send({
      type: "broadcast",
      event: "word_selected",
      payload: { word },
    });
  };

  useEffect(() => {
    if (phase === "PLAYING" && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && phase === "PLAYING" && isHost) {
      const timer = setTimeout(() => {
        startNextTurn();
      }, 500);
      return () => clearTimeout(timer);
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [phase, timeLeft, isHost, startNextTurn]);

  // --- AUTO-SKIP ROUND ---
  useEffect(() => {
    if (!isHost || phase !== "PLAYING" || players.length <= 1 || !drawer)
      return;

    const correctGuessers = new Set(guesses.filter((g) => g.c).map((g) => g.u));

    // Check if everyone except the drawer has guessed correctly
    const nonDrawerPlayers = players.filter((p) => p.username !== drawer);
    const totalGuessers = nonDrawerPlayers.length;

    console.log("[AUTO-SKIP DEBUG]", {
      correctGuessers: Array.from(correctGuessers),
      correctCount: correctGuessers.size,
      totalGuessers,
      nonDrawerPlayers: nonDrawerPlayers.map((p) => p.username),
      drawer,
      allGuesses: guesses,
    });

    if (correctGuessers.size >= totalGuessers && totalGuessers > 0) {
      console.log("[AUTO-SKIP] Triggering auto-skip", {
        correct: correctGuessers.size,
        total: totalGuessers,
      });
      const timer = setTimeout(() => {
        startNextTurn();
      }, 1500); // Slightly faster auto-skip
      return () => clearTimeout(timer);
    }
  }, [guesses, players, isHost, phase, startNextTurn, drawer]);

  // --- ACTIONS ---
  const handleCreateRoom = () => {
    const id = Math.random().toString(36).slice(2, 9);
    const newRoom: Room = {
      id,
      name: roomName || `${username}'s Room`,
      playerCount: 1,
      isPrivate,
      host: username,
      status: "LOBBY",
    };
    setCurrentRoom(newRoom);
    setPhase("LOBBY");
    setShowCreateModal(false);
    setShowReconnect(false);
    setRejoinData(null);
  };

  const joinRoom = (room: Room) => {
    if (room.isPrivate) {
      const pass = prompt("Enter room password:");
      if (pass !== roomPass) {
        alert("Wrong password!");
        return;
      }
    }
    setCurrentRoom(room);
    setPhase("LOBBY");
    setShowReconnect(false);
    setRejoinData(null);
  };

  const handleStartGame = () => {
    if (!isHost || !currentRoom) return;

    if (roomChannelRef.current) {
      roomChannelRef.current.send({
        type: "broadcast",
        event: "game_start",
      });
      setPhase("PLAYING");
      setHostLeft(false);
      startNextTurn();
    }
  };

  const submitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!myGuess.trim() || !currentRoom || !currentWord || drawer === username)
      return;

    const isCorrect =
      myGuess.toLowerCase().trim() === currentWord.word.toLowerCase();

    if (roomChannelRef.current) {
      const payload = { u: username, t: myGuess, c: isCorrect };
      // Broadcast to everyone including host
      roomChannelRef.current.send({
        type: "broadcast",
        event: "guess",
        payload,
      });
      // Update locally for sender immediately
      setGuesses((prev) => [...prev, payload]);
      if (isCorrect) {
        setScore((prev) => prev + 100); // 100 points per guess
      }
    }

    if (isCorrect) {
      // Small confetti-like effect or sound could go here
      const audio = new Audio("/BattleshipSunk.mp3"); // Using existing sound for now or silent
      audio.volume = 0.2;
      audio.play().catch(() => {});
    }

    setMyGuess("");
  };

  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

  const confirmLeave = () => {
    if (phase === "HOME") return;
    setShowLeaveConfirm(true);
  };

  const handleLeave = () => {
    if (currentRoom && isHost && roomChannelRef.current) {
      roomChannelRef.current.send({
        type: "broadcast",
        event: "host_left",
      });
    }
    localStorage.removeItem("draw-it-state");
    setPhase("HOME");
    setCurrentRoom(null);
    setPlayers([]);
    setHostLeft(false);
    setShowLeaveConfirm(false);
  };

  if (phase === "HOME") {
    return (
      <div className="flex flex-col gap-8 max-w-6xl mx-auto px-4 py-8 relative">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-white italic tracking-tighter uppercase mb-2">
              Draw It <span className="text-nexus-violet">Online</span>
            </h1>
            <p className="text-gray-500 font-bold uppercase text-[10px] tracking-widest flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              {rooms.length} Rooms Active
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 bg-linear-to-r from-nexus-violet to-nexus-blue rounded-xl font-black text-white hover:scale-105 transition-all shadow-lg text-sm"
          >
            CREATE ROOM
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="bg-white/5 border border-white/10 p-6 rounded-2xl hover:border-nexus-violet/50 transition-all group"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-xl font-black text-white uppercase italic truncate">
                  {room.name}
                </h3>
                {room.isPrivate && <span className="text-xs">🔒</span>}
              </div>
              <div className="flex justify-between items-end">
                <div className="space-y-1">
                  <p className="text-[10px] text-gray-500 font-black uppercase tracking-widest">
                    Host: {room.host}
                  </p>
                  <p className="text-nexus-cyan font-black text-sm">
                    {room.playerCount}/10 Players
                  </p>
                </div>
                <button
                  onClick={() => joinRoom(room)}
                  disabled={room.playerCount >= 10 || room.status === "PLAYING"}
                  className="px-4 py-2 bg-white/10 hover:bg-white text-gray-400 hover:text-black rounded-lg text-xs font-black transition-all uppercase"
                >
                  {room.status === "PLAYING" ? "In Progress" : "Join"}
                </button>
              </div>
            </div>
          ))}

          {rooms.length === 0 && (
            <div className="col-span-full py-20 bg-white/5 rounded-3xl border border-dashed border-white/10 flex flex-col items-center justify-center gap-4">
              <div className="text-4xl opacity-20 text-white">🎨</div>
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
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-bold focus:outline-none focus:border-nexus-violet transition-all"
                    />
                  </div>
                  <div className="flex items-center gap-4 py-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isPrivate}
                        onChange={(e) => setIsPrivate(e.target.checked)}
                        className="w-4 h-4 rounded border-white/10 bg-white/5 text-nexus-violet focus:ring-nexus-violet"
                      />
                      <span className="text-sm font-bold text-gray-400">
                        Private Room
                      </span>
                    </label>
                  </div>
                  {isPrivate && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                    >
                      <label className="block text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2 ml-1">
                        Password
                      </label>
                      <input
                        type="password"
                        value={roomPass}
                        onChange={(e) => setRoomPass(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-bold focus:outline-none focus:border-nexus-violet transition-all"
                      />
                    </motion.div>
                  )}
                  <div className="flex flex-col gap-3 pt-4">
                    <button
                      onClick={handleCreateRoom}
                      className="w-full py-4 bg-linear-to-r from-nexus-violet to-nexus-blue text-white font-black rounded-xl hover:scale-105 transition-all uppercase shadow-lg"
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
        <ReconnectModal
          isOpen={showReconnect}
          gameName="Draw It"
          roomCode={rejoinData?.currentRoom?.id || ""}
          onConfirm={handleReconnect}
          onDecline={declineReconnect}
        />
      </div>
    );
  }

  if (phase === "LOBBY") {
    return (
      <div className="flex flex-col gap-8 max-w-4xl mx-auto px-4 py-8 relative">
        <div className="flex justify-between items-center bg-white/5 p-8 rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden">
          <div className="relative z-10">
            <h2 className="text-3xl md:text-4xl font-black text-white italic uppercase tracking-tighter mb-1">
              {currentRoom?.name}
            </h2>
            <p className="text-gray-500 font-bold uppercase text-xs tracking-widest">
              Lobby • {players.length}/10 Players
            </p>
          </div>
          {isHost && (
            <button
              onClick={handleStartGame}
              disabled={players.length < 2}
              className="relative z-10 px-8 py-4 bg-white text-black font-black rounded-2xl hover:scale-105 transition-all shadow-xl disabled:opacity-50 uppercase italic"
            >
              Start Match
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
                    <div className="h-10 w-10 rounded-full bg-linear-to-br from-nexus-violet to-nexus-blue flex items-center justify-center font-black text-white uppercase italic">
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
              {Array.from({ length: 10 - players.length }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="border-2 border-dashed border-white/5 h-16 rounded-xl flex items-center justify-center text-[10px] text-gray-700 font-black uppercase tracking-widest"
                >
                  Waiting for player...
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-6">
            <div className="bg-white/5 border border-white/10 rounded-3xl p-8 flex flex-col items-center justify-center text-center">
              <div className="text-4xl mb-4">🚀</div>
              <h4 className="text-white font-black italic uppercase mb-2">
                Ready to Draw?
              </h4>
              <p className="text-gray-500 text-sm font-medium">
                The game starts as soon as the host hits the button. Make sure
                everyone is here!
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

  const isMyTurn = drawer === username;

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto px-4 py-4 h-full min-h-[800px] relative">
      {/* WORD REVEAL OVERLAY */}
      <AnimatePresence>
        {previousWord && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-lg"
          >
            <div className="text-center space-y-4">
              <div className="text-2xl font-bold text-gray-400 uppercase tracking-widest">
                The word was
              </div>
              <div className="text-5xl md:text-8xl font-black italic uppercase tracking-tighter text-nexus-cyan drop-shadow-[0_0_30px_rgba(0,255,255,0.5)]">
                {previousWord}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Area */}
      <div className="w-full flex flex-col lg:flex-row gap-8 items-start max-w-7xl mx-auto">
        {/* Scoreboard Sidebar */}
        <div className="w-full lg:w-64 bg-white/5 border border-white/10 rounded-[2rem] p-6 flex flex-col gap-6 backdrop-blur-md shrink-0">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest">
              PLAYERS
            </h3>
            <span className="text-[10px] text-nexus-blue font-bold px-2 py-0.5 bg-nexus-blue/10 rounded-full border border-nexus-blue/20">
              {players.length}/8
            </span>
          </div>

          <div className="flex flex-col gap-3">
            {players.map((p) => {
              const hasGuessed = guesses.some((g) => g.u === p.username && g.c);
              const isDrawing = drawer === p.username;

              return (
                <div
                  key={p.username}
                  className={`
                    flex items-center justify-between p-3 rounded-xl border transition-all
                    ${
                      isDrawing
                        ? "bg-nexus-blue/10 border-nexus-blue/40"
                        : "bg-black/20 border-white/5"
                    }
                  `}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div
                        className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-black italic
                        ${
                          isDrawing
                            ? "bg-nexus-blue text-white"
                            : "bg-white/5 text-gray-400"
                        }
                      `}
                      >
                        {p.username[0].toUpperCase()}
                      </div>
                      {hasGuessed && (
                        <div className="absolute -top-1 -right-1 h-4 w-4 bg-nexus-green rounded-full flex items-center justify-center text-[10px] text-white shadow-lg">
                          ✓
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-black text-white italic truncate max-w-[100px]">
                        {p.username}
                      </div>
                      <div className="text-[10px] text-gray-500 font-bold">
                        {p.score} PTS
                      </div>
                    </div>
                  </div>
                  {isDrawing && (
                    <span className="text-[10px] animate-pulse">🎨</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Canvas & Chat */}
        <div className="flex-1 flex flex-col gap-6 min-w-0">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between px-6 py-3 bg-white/5 rounded-2xl border border-white/10">
              <div className="flex items-center gap-3">
                <div className="text-nexus-blue text-lg font-black italic animate-pulse">
                  {timeLeft}s
                </div>
                <div className="h-4 w-px bg-white/10" />
                <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                  {isMyTurn
                    ? "YOUR TURN TO DRAW"
                    : `${drawer || "Someone"} is drawing`}
                </div>
              </div>

              <button
                onClick={() => router.push("/instructions/draw-it")}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors flex items-center gap-2"
              >
                <span>📖</span>
                <span>How to Play</span>
              </button>

              {isMyTurn && wordChoices.length > 0 && !currentWord && (
                <div className="flex flex-col gap-2 px-6 py-4 bg-nexus-blue/10 border border-nexus-blue/20 rounded-2xl">
                  <div className="text-xs font-bold text-gray-400 uppercase tracking-widest text-center mb-2">
                    Choose Your Word
                  </div>
                  <div className="flex gap-2">
                    {wordChoices.map((choice, idx) => (
                      <button
                        key={idx}
                        onClick={() => selectWord(choice)}
                        className="flex-1 px-4 py-3 bg-nexus-cyan/20 hover:bg-nexus-cyan/40 border border-nexus-cyan/30 hover:border-nexus-cyan rounded-xl text-white font-black uppercase tracking-wider text-sm transition-all hover:scale-105"
                      >
                        {choice.word}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isMyTurn && currentWord && (
                <div className="px-6 py-1.5 bg-nexus-blue rounded-full text-white text-xs font-black uppercase tracking-[0.2em] shadow-[0_0_20px_rgba(0,100,255,0.4)]">
                  {currentWord.word}
                </div>
              )}

              {!isMyTurn && currentWord && (
                <div className="flex gap-2">
                  {currentWord.word.split("").map((char, i) => (
                    <div
                      key={i}
                      className="w-4 border-b-2 border-white/20 text-center text-xs font-black text-white"
                    >
                      {guesses.some((g) => g.u === username && g.c) ? char : ""}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DrawingCanvas
              isDrawer={isMyTurn}
              onDraw={(path) => {
                if (currentRoom && roomChannelRef.current) {
                  roomChannelRef.current.send({
                    type: "broadcast",
                    event: "draw",
                    payload: path,
                  });
                }
              }}
              remotePath={remotePath}
              clearTrigger={clearTrigger}
            />
          </div>

          {/* Input Area */}
          {!isMyTurn && (
            <div className="relative group">
              <input
                type="text"
                placeholder="Type your guess here..."
                value={myGuess}
                onChange={(e) => setMyGuess(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitGuess(e)}
                disabled={guesses.some((g) => g.u === username && g.c)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white font-black placeholder:text-gray-600 focus:outline-none focus:border-nexus-blue transition-all uppercase tracking-widest"
              />
              <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-gray-600 uppercase tracking-widest group-focus-within:text-nexus-blue transition-colors">
                Press Enter
              </div>
            </div>
          )}
        </div>

        {/* Guess Log */}
        <div className="w-full lg:w-72 h-[600px] bg-white/5 border border-white/10 rounded-[2rem] flex flex-col backdrop-blur-md overflow-hidden">
          <div className="p-4 border-b border-white/5">
            <h3 className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
              GUESS LOG
            </h3>
          </div>
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2 scrollbar-hide">
            {guesses.map((g, i) => (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                key={i}
                className={`p-2 rounded-xl text-xs font-black ${
                  g.c
                    ? "bg-nexus-green/10 text-nexus-green border border-nexus-green/20"
                    : "text-gray-400"
                }`}
              >
                <span className="opacity-40">{g.u}:</span>{" "}
                <span className="uppercase">{g.t}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {hostLeft && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <div className="bg-nexus-dark border border-red-500/30 p-12 rounded-[2.5rem] flex flex-col items-center gap-8 shadow-2xl text-center">
              <div className="text-6xl animate-bounce">📡</div>
              <div className="space-y-4">
                <h3 className="text-3xl font-black text-white italic uppercase">
                  Connection Severed
                </h3>
                <p className="text-gray-400 font-bold uppercase tracking-widest text-sm max-w-sm">
                  The host has closed the room. You will be returned to the
                  lobby.
                </p>
              </div>
              <button
                onClick={confirmLeave}
                className="px-12 py-4 bg-red-500 text-white font-black rounded-2xl hover:bg-red-600 transition-colors uppercase tracking-widest shadow-xl"
              >
                Exit Room
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      <div className="fixed bottom-6 left-6 z-60 flex gap-4">
        <button
          onClick={confirmLeave}
          className="px-4 py-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 rounded-xl transition-all font-black uppercase text-[10px] tracking-widest shadow-2xl backdrop-blur-md"
        >
          Leave
        </button>
        <button
          onClick={() => router.push("/instructions/draw-it")}
          className="px-4 py-2 bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all hover:scale-105 flex items-center gap-2 text-white shadow-2xl"
        >
          <span className="text-sm">📖</span>
          <span>How to Play</span>
        </button>
      </div>

      <ConfirmModal
        isOpen={showLeaveConfirm}
        title="Leave Game?"
        message={
          isHost
            ? "You are the host. Leaving will close the room for everyone."
            : "Are you sure you want to leave the game?"
        }
        confirmText="Leave"
        danger={isHost}
        onConfirm={handleLeave}
        onCancel={() => setShowLeaveConfirm(false)}
      />
    </div>
  );
}
