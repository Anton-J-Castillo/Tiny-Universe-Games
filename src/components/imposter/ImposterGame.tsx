"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import { getPersistentGuestId } from "@/lib/multiplayer/identity";
import { IMPOSTER_WORDS } from "./WordList";

type GamePhase =
  | "HUB"
  | "LOBBY"
  | "ASSIGNING"
  | "SPEAKING"
  | "DISCUSSION"
  | "VOTING"
  | "IMPOSTER_GUESS"
  | "RESULT";

interface ImposterRoomState extends Record<string, unknown> {
  phase: GamePhase;
  wordObj?: { category: string; word: string; hint: string };
  imposterId?: string;
  currentSpeakerIdx?: number;
  timerStartedAt?: number;
  words?: Record<string, string>; // PlayerID -> their word association
  votes?: Record<string, string>; // VoterID -> TargetID
  imposterGuess?: string;
  winner?: "CITIZENS" | "IMPOSTER";
  scores?: Record<string, number>;
  messages?: { sender: string; text: string; id: string; time: number }[];
}

export default function ImposterGame() {
  const { user } = useAuth();
  const [userId] = useState(() => user?.id || getPersistentGuestId());
  const username = useMemo(() => {
    return (
      user?.user_metadata?.username ||
      user?.email?.split("@")[0] ||
      `Player ${userId.split("-").pop()?.substring(0, 4).toUpperCase()}`
    );
  }, [user, userId]);

  const {
    room,
    players,
    onlineCount,
    findOrCreateMatch,
    joinOrCreateRoom,
    updateRoom,
    updateRoomState,
    leaveRoom,
  } = useSupabaseGame<ImposterRoomState, Record<string, unknown>, string>(
    "imposter",
    userId,
    username,
  );

  // Removed duplicate updateRoomState declaration

  const [internalSearching, setInternalSearching] = useState(false);
  const [localInput, setLocalInput] = useState("");
  const chatEndRef = React.useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [room?.state?.messages]);

  const handleExit = useCallback(async () => {
    setInternalSearching(false);
    await leaveRoom();
  }, [leaveRoom]);

  // Derived
  const phase =
    room?.status === "LOBBY" ? "LOBBY" : room?.state?.phase || "HUB";
  const isHost = room?.host_id === userId;
  const isImposter = room?.state?.imposterId === userId;

  const resolveVotes = useCallback(() => {
    if (!isHost || !room?.state) return;
    const votes = room.state.votes || {};

    // Resolve votes
    const tallies: Record<string, number> = {};
    Object.values(votes).forEach((id) => {
      if (id !== "SKIP") {
        tallies[id] = (tallies[id] || 0) + 1;
      }
    });

    const skipCount = Object.values(votes).filter((v) => v === "SKIP").length;

    let mostVotedId = "";
    let maxVotes = 0;
    let isTie = false;

    Object.entries(tallies).forEach(([id, count]) => {
      if (count > maxVotes) {
        maxVotes = count;
        mostVotedId = id;
        isTie = false;
      } else if (count === maxVotes) {
        isTie = true;
      }
    });

    // If skip wins or a tie occurs, nobody is ejected
    if (skipCount >= maxVotes || isTie || !mostVotedId) {
      // Loop back to Discussion phase instead of ending game
      updateRoomState({
        phase: "DISCUSSION",
        timerStartedAt: Date.now(),
        votes: {}, // Reset votes for next round
        wordObj: room.state.wordObj, // Explicitly preserve
        imposterId: room.state.imposterId, // Explicitly preserve
      });
      return;
    }

    if (mostVotedId === room.state.imposterId) {
      updateRoomState({
        phase: "IMPOSTER_GUESS",
        timerStartedAt: Date.now(),
        wordObj: room.state.wordObj,
        imposterId: room.state.imposterId,
      });
    } else {
      updateRoomState({
        phase: "RESULT",
        winner: "IMPOSTER",
        wordObj: room.state.wordObj,
        imposterId: room.state.imposterId,
      });
    }
  }, [isHost, room, updateRoomState]);

  const handleTimerEnd = useCallback(() => {
    if (!isHost || !room) return;

    if (phase === "SPEAKING") {
      const nextIdx = (room.state.currentSpeakerIdx || 0) + 1;
      if (nextIdx >= players.length) {
        updateRoomState({ phase: "DISCUSSION", timerStartedAt: Date.now() });
      } else {
        updateRoomState({
          currentSpeakerIdx: nextIdx,
          timerStartedAt: Date.now(),
        });
      }
    } else if (phase === "DISCUSSION") {
      updateRoomState({ phase: "VOTING", timerStartedAt: Date.now() });
    } else if (phase === "VOTING") {
      // Force resolve votes if time runs out
      resolveVotes();
    }
  }, [isHost, room, players.length, phase, resolveVotes, updateRoomState]);

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => a.user_id.localeCompare(b.user_id));
  }, [players]);

  const currentSpeaker = useMemo(() => {
    const idx = room?.state?.currentSpeakerIdx;
    if (idx === undefined) return null;
    return sortedPlayers[idx];
  }, [sortedPlayers, room]);

  // AUTO-EXIT: Return to hub if room becomes underpopulated mid-game
  useEffect(() => {
    if (
      room &&
      !internalSearching &&
      phase !== "HUB" &&
      phase !== "LOBBY" &&
      players.length < 2
    ) {
      console.log(
        "[Imposter] Opponent left. Waiting 5s grace period before exit...",
      );
      const timer = setTimeout(() => {
        // Re-check after 5 seconds
        if (players.length < 2) {
          console.log("[Imposter] Grace period expired. Returning to hub.");
          handleExit();
        } else {
          console.log("[Imposter] Connection restored. Aborting exit.");
        }
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [room, internalSearching, phase, players.length, handleExit]);

  // Timer logic
  const [timeLeft, setTimeLeft] = useState(0);
  useEffect(() => {
    if (!room?.state?.timerStartedAt) return;

    const duration =
      phase === "SPEAKING"
        ? 10
        : phase === "DISCUSSION"
          ? 20
          : phase === "VOTING"
            ? 30
            : 0;
    if (duration === 0) return;

    const interval = setInterval(() => {
      const elapsed = Math.floor(
        (Date.now() - (room.state.timerStartedAt || 0)) / 1000,
      );
      const remaining = Math.max(0, duration - elapsed);
      setTimeLeft(remaining);

      if (remaining === 0 && isHost) {
        handleTimerEnd();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [room?.state?.timerStartedAt, phase, isHost, handleTimerEnd]);

  const startGame = useCallback(() => {
    if (!isHost || players.length < 2) return;
    const randomWord =
      IMPOSTER_WORDS[Math.floor(Math.random() * IMPOSTER_WORDS.length)];
    const randomImposter =
      players[Math.floor(Math.random() * players.length)].user_id;

    updateRoom({
      status: "PLAYING",
      state: {
        phase: "ASSIGNING",
        wordObj: randomWord,
        imposterId: randomImposter,
        words: {},
        votes: {},
        currentSpeakerIdx: 0,
        timerStartedAt: Date.now(),
        messages: [],
      },
    });

    // Auto move to speaking after 5 seconds of assigning
    setTimeout(() => {
      updateRoomState({ phase: "SPEAKING", timerStartedAt: Date.now() });
    }, 5000);
  }, [isHost, players, updateRoom, updateRoomState]);

  const submitWord = useCallback(() => {
    if (!localInput.trim() || !room?.state) return;
    const submission = localInput.trim();
    updateRoomState({
      words: { ...(room.state.words || {}), [userId]: submission },
    });
    setLocalInput("");

    // Advance to next speaker or Discussion phase
    if (isHost && phase === "SPEAKING") {
      const nextIdx = (room.state.currentSpeakerIdx || 0) + 1;
      if (nextIdx >= players.length) {
        updateRoomState({ phase: "DISCUSSION", timerStartedAt: Date.now() });
      } else {
        updateRoomState({
          currentSpeakerIdx: nextIdx,
          timerStartedAt: Date.now(),
        });
      }
    }
  }, [
    localInput,
    userId,
    room,
    updateRoomState,
    isHost,
    players.length,
    phase,
  ]);

  // Host-side turn advancement: If current speaker has submitted, advance.
  useEffect(() => {
    if (isHost && phase === "SPEAKING" && room?.state?.words) {
      const speakerId = currentSpeaker?.user_id;
      if (speakerId && room.state.words[speakerId]) {
        // Current speaker has submitted, advance after a short delay for sync
        const timer = setTimeout(() => {
          const nextIdx = (room.state.currentSpeakerIdx || 0) + 1;
          if (nextIdx >= players.length) {
            updateRoomState({
              phase: "DISCUSSION",
              timerStartedAt: Date.now(),
            });
          } else {
            updateRoomState({
              currentSpeakerIdx: nextIdx,
              timerStartedAt: Date.now(),
            });
          }
        }, 1000);
        return () => clearTimeout(timer);
      }
    }
  }, [
    isHost,
    phase,
    room?.state?.words,
    room?.state?.currentSpeakerIdx,
    currentSpeaker,
    players.length,
    updateRoomState,
  ]);

  const castVote = useCallback(
    (targetId: string) => {
      if (!room?.state) return;
      // Allow only one vote
      if (room.state.votes?.[userId]) return;
      updateRoomState({
        votes: { ...(room.state.votes || {}), [userId]: targetId },
      });
    },
    [userId, room, updateRoomState],
  );

  const sendMessage = useCallback(
    (msg: string) => {
      if (!msg.trim() || !room?.state) return;
      const newMessage = {
        sender: username,
        text: msg.trim(),
        id: Math.random().toString(36).substring(2, 9),
        time: Date.now(),
      };
      updateRoomState({
        messages: [...(room.state.messages || []), newMessage],
      });
    },
    [username, room, updateRoomState],
  );

  // Rematch logic removed per request.

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-background min-h-[80vh]">
        <h1 className="text-6xl sm:text-8xl font-black italic tracking-tighter bg-linear-to-r from-red-500 to-orange-500 bg-clip-text text-transparent uppercase text-center">
          IMPOSTER
        </h1>
        <div className="flex flex-col md:flex-row gap-8 w-full max-w-4xl px-4">
          <button
            onClick={async () => {
              const code = Math.random()
                .toString(36)
                .substring(2, 7)
                .toUpperCase();
              await joinOrCreateRoom(code);
            }}
            className="flex-1 group relative p-8 bg-card border-4 border-border rounded-[2rem] hover:scale-[1.02] transition-all overflow-hidden shadow-sm"
          >
            <div className="text-3xl font-black italic text-red-500 mb-2 text-center">
              CREATE MISSION
            </div>
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest text-center">
              Host the Investigation
            </div>
          </button>

          <button
            disabled={internalSearching}
            onClick={() => {
              setInternalSearching(true);
              findOrCreateMatch(8).finally(() => setInternalSearching(false));
            }}
            className="flex-1 group relative p-8 bg-card border-4 border-red-500/50 rounded-[2rem] hover:scale-[1.02] transition-all overflow-hidden shadow-sm disabled:opacity-50"
          >
            <div className="text-3xl font-black italic text-foreground mb-2 text-center underline decoration-red-500">
              {internalSearching
                ? players.length >= 2
                  ? "MATCH FOUND!"
                  : "SCANNING..."
                : "QUICK JOIN"}
            </div>
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest text-center">
              {onlineCount} Spies Online
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (phase === "LOBBY") {
    return (
      <div className="flex flex-col items-center gap-8 py-12 px-4 max-w-4xl mx-auto w-full">
        <h2 className="text-4xl font-black italic text-foreground uppercase tracking-tighter">
          Mission Briefing Room
        </h2>
        <div className="w-full bg-card border-4 border-border rounded-[3rem] p-8 space-y-8 shadow-xl">
          <div className="flex justify-between items-center px-4">
            <span className="text-sm font-black text-gray-400">
              AGENTS ARRIVED: {players.length}
            </span>
            {isHost && (
              <button
                disabled={players.length < 2}
                onClick={startGame}
                className="px-8 py-4 bg-red-600 hover:bg-red-500 text-white font-black uppercase tracking-widest rounded-full transition-all disabled:opacity-30"
              >
                Launch Protocol
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {sortedPlayers.map((p) => (
              <div
                key={p.user_id}
                className="p-4 bg-muted border-2 border-border rounded-2xl text-center"
              >
                <span className="font-black uppercase text-xs">
                  {p.username}
                </span>
              </div>
            ))}
          </div>
          <div className="text-center pt-4 border-t border-border">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-[0.4em]">
              ROOM CODE: <span className="text-foreground">{room?.code}</span>
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 py-4 px-4 max-w-6xl mx-auto w-full h-dvh max-h-dvh overflow-hidden">
      {/* Game Header */}
      <div className="w-full bg-card p-4 md:p-6 rounded-2xl md:rounded-3xl border-4 border-border flex justify-between items-center shadow-lg relative shrink-0">
        <button
          onClick={handleExit}
          className="absolute -top-12 left-0 text-muted-foreground hover:text-foreground font-black uppercase text-xs tracking-widest"
        >
          ← Abort Mission
        </button>
        <div className="flex items-center gap-4">
          <div
            className={`w-3 h-3 rounded-full animate-pulse ${isImposter ? "bg-red-500" : "bg-green-500"}`}
          />
          <span className="text-xs font-black uppercase tracking-widest">
            {phase}
          </span>
        </div>
        {timeLeft > 0 && (
          <div
            className={`text-4xl font-black italic ${timeLeft < 5 ? "text-red-500 animate-bounce" : "text-foreground"}`}
          >
            0:{timeLeft.toString().padStart(2, "0")}
          </div>
        )}
      </div>

      {/* Role Reveal / Secret Info */}
      {(phase === "ASSIGNING" ||
        phase === "SPEAKING" ||
        phase === "DISCUSSION" ||
        phase === "VOTING" ||
        phase === "IMPOSTER_GUESS") && (
        <div className="w-full bg-card border-4 border-red-500/20 p-4 md:p-8 rounded-[1.5rem] md:rounded-[2.5rem] shadow-xl text-center relative overflow-hidden shrink-0">
          <div className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-transparent via-red-500/50 to-transparent" />
          <div className="space-y-2">
            <span className="text-[10px] font-black text-red-500 uppercase tracking-[0.4em]">
              Confidential Protocol
            </span>
            <h3 className="text-2xl md:text-6xl font-black italic text-foreground tracking-tighter uppercase animate-in fade-in zoom-in duration-500">
              {room?.state?.imposterId === undefined
                ? "PREPARING MISSION..."
                : isImposter
                  ? "YOU ARE THE IMPOSTER"
                  : "YOU ARE A CITIZEN"}
            </h3>
            <div className="mt-4 md:mt-8 p-4 md:p-6 bg-muted rounded-2xl border-2 border-border inline-block min-w-[150px] shadow-sm">
              <span className="text-xs font-black text-muted-foreground uppercase block mb-1">
                Target Concept
              </span>
              <span className="text-3xl font-black text-foreground uppercase tracking-widest">
                {room?.state?.imposterId === undefined
                  ? "???"
                  : isImposter
                    ? room?.state?.wordObj?.hint
                    : room?.state?.wordObj?.word}
              </span>
            </div>
            {isImposter && (
              <p className="mt-4 text-xs font-bold text-red-500 uppercase tracking-widest italic animate-pulse">
                Blend in. Do not let them catch you.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Round Robin Speaking */}
      {phase === "SPEAKING" && (
        <div className="w-full max-w-4xl space-y-8">
          <div className="text-center space-y-2">
            <h4 className="text-sm font-black text-muted-foreground uppercase tracking-widest">
              {currentSpeaker?.user_id === userId
                ? "Your Turn! Transmit a word related to the secret concept."
                : currentSpeaker
                  ? `Waiting for ${currentSpeaker.username} to transmit...`
                  : "Scanning for next agent..."}
            </h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Player List & Status */}
            <div className="space-y-4">
              <div className="bg-card border-4 border-border rounded-3xl p-6 shadow-lg">
                <h5 className="text-xs font-black text-muted-foreground uppercase mb-4 tracking-widest">
                  Active Agents
                </h5>
                <div className="space-y-3">
                  {sortedPlayers.map((p, idx) => {
                    const hasSubmitted = room?.state?.words?.[p.user_id];
                    const isCurrent = idx === room?.state?.currentSpeakerIdx;

                    return (
                      <div
                        key={p.user_id}
                        className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all ${
                          isCurrent
                            ? "bg-red-500/10 border-red-500 scale-[1.02] shadow-md"
                            : "bg-muted border-border opacity-70"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-2 h-2 rounded-full ${isCurrent ? "bg-red-500 animate-pulse" : "bg-gray-400"}`}
                          />
                          <span className="font-black uppercase text-sm">
                            {p.username}
                            {p.user_id === userId && " (YOU)"}
                          </span>
                        </div>
                        {hasSubmitted ? (
                          <span className="bg-red-500 text-white text-[10px] font-black px-2 py-1 rounded-md uppercase">
                            Received: {room?.state?.words?.[p.user_id]}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-muted-foreground uppercase italic px-2 py-1">
                            {isCurrent ? "TRANSMITTING..." : "WAITING"}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Input Hook */}
            <div className="flex flex-col justify-center gap-6">
              {currentSpeaker?.user_id === userId ? (
                <div className="bg-card border-4 border-red-500 rounded-[2.5rem] p-8 shadow-2xl space-y-6">
                  <div className="text-center space-y-1">
                    <span className="text-[10px] font-black text-red-500 uppercase tracking-widest">
                      Secure Uplink Active
                    </span>
                    <h2 className="text-2xl font-black italic text-foreground uppercase">
                      Submit Your Association
                    </h2>
                  </div>
                  <input
                    value={localInput}
                    onChange={(e) => setLocalInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && submitWord()}
                    placeholder="1 WORD ONLY..."
                    className="w-full bg-muted border-4 border-border rounded-2xl px-6 py-5 text-center font-black uppercase text-2xl focus:border-red-500 outline-none transition-all"
                    autoFocus
                  />
                  <button
                    onClick={submitWord}
                    disabled={!localInput.trim()}
                    className="w-full py-5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-black uppercase tracking-[0.2em] rounded-2xl transition-all shadow-lg active:scale-95"
                  >
                    Transmit Signal
                  </button>
                </div>
              ) : (
                <div className="bg-card border-4 border-border border-dashed rounded-[2.5rem] p-12 flex flex-col items-center gap-4 opacity-50 text-center">
                  <div className="w-12 h-12 border-4 border-muted-foreground border-t-transparent rounded-full animate-spin" />
                  <p className="font-black text-muted-foreground uppercase tracking-widest">
                    Awaiting Encryption...
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Discussion / Voting / Results Layout */}
      {(phase === "DISCUSSION" ||
        phase === "VOTING" ||
        phase === "IMPOSTER_GUESS" ||
        phase === "RESULT") && (
        <div className="w-full flex flex-col gap-4 flex-1 min-h-0 overflow-hidden">
          {/* Top Section: Mission Log (Evidence) */}
          <div className="w-full bg-card border-4 border-border rounded-[1.5rem] md:rounded-[2.5rem] p-4 md:p-6 shadow-xl overflow-x-auto shrink-0 scrollbar-hide">
            <h4 className="text-xs font-black text-muted-foreground uppercase mb-4 tracking-widest border-b border-border pb-2">
              Mission Log & Evidence
            </h4>
            <div className="flex gap-4 min-w-0">
              {sortedPlayers.map((p) => (
                <div
                  key={p.user_id}
                  className={`flex-none w-36 md:w-48 p-3 md:p-4 rounded-xl md:rounded-2xl border-2 transition-all ${
                    phase === "VOTING" &&
                    p.user_id !== userId &&
                    !room?.state?.votes?.[userId]
                      ? "cursor-pointer hover:border-red-500 hover:bg-muted"
                      : "border-border bg-muted/30"
                  } ${room?.state?.votes?.[userId] === p.user_id ? "border-red-500 bg-red-500/10 shadow-sm shadow-red-500/20" : ""} ${room?.state?.imposterId === p.user_id && phase === "RESULT" ? "border-red-500 ring-2 ring-red-500/20" : ""}`}
                  onClick={() =>
                    phase === "VOTING" &&
                    p.user_id !== userId &&
                    castVote(p.user_id)
                  }
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] font-black text-muted-foreground uppercase truncate max-w-[100px]">
                      {p.username}
                    </span>
                    {room?.state?.imposterId === p.user_id &&
                      phase === "RESULT" && (
                        <span className="bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded uppercase shrink-0">
                          IMPOSTER
                        </span>
                      )}
                    {room?.state?.votes?.[p.user_id] && phase === "VOTING" && (
                      <div className="flex items-center gap-1 shrink-0">
                        <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                        <span className="text-[8px] font-black text-green-500 uppercase">
                          Voted
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="text-base font-black text-foreground italic uppercase wrap-break-word leading-tight">
                    {room?.state?.words?.[p.user_id] || "SILENT"}
                  </div>
                </div>
              ))}
            </div>
            {phase === "VOTING" && !room?.state?.votes?.[userId] && (
              <p className="mt-4 text-[10px] font-bold text-red-500 uppercase tracking-widest text-center animate-pulse">
                Identify the Imposter and cast your vote above
              </p>
            )}
          </div>

          {/* Bottom Section: Chat / Guess Area */}
          <div className="flex-1 flex flex-col bg-card border-4 border-border rounded-[2.5rem] p-4 md:p-6 shadow-xl min-h-0 h-full overflow-hidden">
            {phase === "DISCUSSION" || phase === "VOTING" ? (
              <div className="flex flex-col h-full gap-4">
                <div className="flex justify-between items-center border-b border-border pb-4">
                  <h3 className="text-xl font-black italic uppercase text-foreground">
                    Public Uplink - {phase}
                  </h3>
                  <div className="flex items-center gap-3">
                    {phase === "VOTING" && !room?.state?.votes?.[userId] && (
                      <button
                        onClick={() => castVote("SKIP")}
                        className="px-6 py-2 bg-muted hover:bg-muted/80 text-muted-foreground border-2 border-border font-black uppercase text-xs rounded-full transition-all"
                      >
                        Skip Vote
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                  {(room?.state?.messages || []).map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.sender === username ? "items-end" : "items-start"}`}
                    >
                      <span className="text-[10px] font-black text-muted-foreground uppercase mb-1">
                        {msg.sender}
                      </span>
                      <div
                        className={`px-4 py-2 rounded-2xl max-w-[80%] font-bold ${
                          msg.sender === username
                            ? "bg-red-500 text-white rounded-tr-none"
                            : "bg-muted text-foreground rounded-tl-none border-2 border-border"
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                  {(room?.state?.messages || []).length === 0 && (
                    <div className="h-full flex items-center justify-center text-muted-foreground font-bold italic uppercase opacity-50">
                      Transmission Channel Empty...
                    </div>
                  )}
                </div>

                <div className="flex gap-4 mt-4">
                  <input
                    value={localInput}
                    onChange={(e) => setLocalInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        sendMessage(localInput);
                        setLocalInput("");
                      }
                    }}
                    placeholder="Type a message..."
                    className="flex-1 bg-muted border-2 border-border rounded-xl px-4 py-3 font-bold text-foreground placeholder:text-muted-foreground/50 focus:border-red-500 outline-none transition-all"
                  />
                  <button
                    onClick={() => {
                      sendMessage(localInput);
                      setLocalInput("");
                    }}
                    className="px-6 bg-red-600 hover:bg-red-500 text-white font-black uppercase text-xs rounded-xl transition-all shadow-lg"
                  >
                    Send
                  </button>
                </div>
              </div>
            ) : phase === "IMPOSTER_GUESS" ? (
              <div className="w-full flex-1 flex flex-col items-center justify-center gap-8">
                <div className="text-center space-y-4">
                  <h2 className="text-4xl font-black italic uppercase text-red-500">
                    COMPROMISED!
                  </h2>
                  <p className="font-bold text-muted-foreground uppercase tracking-widest">
                    One last chance: What was the secret word?
                  </p>
                </div>

                {isImposter ? (
                  <div className="w-full max-w-md space-y-4">
                    <input
                      value={localInput}
                      onChange={(e) => setLocalInput(e.target.value)}
                      placeholder="Type the secret word..."
                      className="w-full bg-muted border-4 border-red-500 rounded-2xl px-6 py-4 text-center font-black uppercase text-2xl text-foreground focus:ring-4 ring-red-500/20 outline-none"
                    />
                    <button
                      onClick={() => {
                        if (
                          localInput.trim().toUpperCase() ===
                          room?.state?.wordObj?.word.toUpperCase()
                        ) {
                          updateRoomState({
                            phase: "RESULT",
                            winner: "IMPOSTER",
                            wordObj: room?.state?.wordObj,
                            imposterId: room?.state?.imposterId,
                          });
                        } else {
                          updateRoomState({
                            phase: "RESULT",
                            winner: "CITIZENS",
                            wordObj: room?.state?.wordObj,
                            imposterId: room?.state?.imposterId,
                          });
                        }
                      }}
                      className="w-full py-5 bg-red-600 text-white font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-red-500 shadow-xl"
                    >
                      Final Guess
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-4">
                    <div className="w-16 h-16 border-4 border-red-500 border-t-transparent rounded-full animate-spin" />
                    <p className="font-black italic text-muted-foreground uppercase tracking-widest">
                      Waiting for Imposter&apos;s desperate move...
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full flex-1 flex flex-col items-center justify-center gap-8 text-center bg-card rounded-[3rem] p-12 relative overflow-hidden">
                <div className="absolute inset-0 bg-red-500/5 pointer-events-none" />
                <h2 className="text-5xl sm:text-7xl font-black italic tracking-tighter text-foreground uppercase mb-4 relative z-10">
                  {room?.state?.winner === "IMPOSTER"
                    ? "IMPOSTER WINS"
                    : "CITIZENS WIN"}
                </h2>
                <div className="space-y-4 relative z-10">
                  <div className="text-2xl font-black text-muted-foreground uppercase tracking-widest">
                    Secret Word Was
                  </div>
                  <div className="text-6xl sm:text-7xl font-black text-nexus-cyan underline decoration-red-500">
                    {room?.state?.wordObj?.word || "REVEALING..."}
                  </div>
                </div>
                <div className="relative z-10 mt-8">
                  <button
                    onClick={handleExit}
                    className="px-12 py-5 bg-red-600 text-white font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all shadow-xl"
                  >
                    Exit to Lobby
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
