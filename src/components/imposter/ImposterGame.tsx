"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import { getPersistentGuestId } from "@/lib/multiplayer/identity";
import { IMPOSTER_WORDS } from "./WordList";
import { supabase } from "@/lib/supabase";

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
  rematch_requested_by?: string | null;
  rematch_accepted_by?: string | null;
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
    updateRoomState,
    leaveRoom,
    requestRematch,
    acceptRematch,
    declineRematch,
  } = useSupabaseGame<ImposterRoomState, Record<string, unknown>, string>(
    "imposter",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);
  const [localInput, setLocalInput] = useState("");

  const handleExit = useCallback(async () => {
    setInternalSearching(false);
    await leaveRoom();
  }, [leaveRoom]);

  // Derived
  const phase = room?.state?.phase || "HUB";
  const isHost = room?.host_id === userId;
  const isImposter = room?.state?.imposterId === userId;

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
      updateRoomState({ phase: "VOTING" });
    }
  }, [isHost, room, players.length, phase, updateRoomState]);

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
      console.log("[Imposter] Opponent left. Returning to hub.");
      const timer = setTimeout(() => handleExit(), 0);
      return () => clearTimeout(timer);
    }
  }, [room, internalSearching, phase, players.length, handleExit]);

  // Timer logic
  const [timeLeft, setTimeLeft] = useState(0);
  useEffect(() => {
    if (!room?.state?.timerStartedAt) return;

    const duration =
      phase === "SPEAKING" ? 10 : phase === "DISCUSSION" ? 30 : 0;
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
    if (!isHost || players.length < 3) return;
    const randomWord =
      IMPOSTER_WORDS[Math.floor(Math.random() * IMPOSTER_WORDS.length)];
    const randomImposter =
      players[Math.floor(Math.random() * players.length)].user_id;

    updateRoomState({
      phase: "ASSIGNING",
      wordObj: randomWord,
      imposterId: randomImposter,
      words: {},
      votes: {},
      currentSpeakerIdx: 0,
      timerStartedAt: Date.now(),
    });

    // Set status to PLAYING so it doesn't show up in quick join
    supabase.from("game_rooms").update({ status: "PLAYING" }).eq("id", room.id);

    // Auto move to speaking after 5 seconds of assigning
    setTimeout(() => {
      updateRoomState({ phase: "SPEAKING", timerStartedAt: Date.now() });
    }, 5000);
  }, [isHost, players, updateRoomState, room]);

  const submitWord = useCallback(() => {
    if (!localInput.trim() || !room?.state) return;
    updateRoomState({
      words: { ...(room.state.words || {}), [userId]: localInput.trim() },
    });
    setLocalInput("");
  }, [localInput, userId, room, updateRoomState]);

  const castVote = useCallback(
    (targetId: string) => {
      if (!room?.state) return;
      updateRoomState({
        votes: { ...(room.state.votes || {}), [userId]: targetId },
      });
    },
    [userId, room, updateRoomState],
  );

  // Voting resolution
  useEffect(() => {
    if (isHost && phase === "VOTING") {
      const voteCount = Object.keys(room?.state?.votes || {}).length;
      if (voteCount === players.length && players.length > 0) {
        // Resolve votes
        const tallies: Record<string, number> = {};
        Object.values(room.state.votes || {}).forEach((id) => {
          tallies[id] = (tallies[id] || 0) + 1;
        });

        let mostVotedId = "";
        let maxVotes = 0;
        Object.entries(tallies).forEach(([id, count]) => {
          if (count > maxVotes) {
            maxVotes = count;
            mostVotedId = id;
          }
        });

        if (mostVotedId === room.state.imposterId) {
          updateRoomState({
            phase: "IMPOSTER_GUESS",
            timerStartedAt: Date.now(),
          });
        } else {
          updateRoomState({ phase: "RESULT", winner: "IMPOSTER" });
        }
      }
    }
  }, [
    isHost,
    phase,
    room?.state?.votes,
    players.length,
    room?.state?.imposterId,
    updateRoomState,
  ]);

  // --- Rematch Logic (Host Only) ---
  useEffect(() => {
    const handleRematchTransition = async () => {
      const remitReq = room?.state?.rematch_requested_by;
      const remitAcc = room?.state?.rematch_accepted_by;

      if (room && remitAcc && isHost && remitAcc !== remitReq) {
        // Calculate new scores before starting new round
        const currentScores = room.state?.scores || {};
        const newScores = { ...currentScores };
        if (room.state?.winner === "IMPOSTER" && room.state.imposterId) {
          newScores[room.state.imposterId] =
            (newScores[room.state.imposterId] || 0) + 1;
        } else if (room.state?.winner === "CITIZENS") {
          players.forEach((p) => {
            if (p.user_id !== room.state.imposterId) {
              newScores[p.user_id] = (newScores[p.user_id] || 0) + 1;
            }
          });
        }

        const randomWord =
          IMPOSTER_WORDS[Math.floor(Math.random() * IMPOSTER_WORDS.length)];
        const randomImposter =
          players[Math.floor(Math.random() * players.length)].user_id;

        await supabase
          .from("game_rooms")
          .update({
            status: "PLAYING",
            state: {
              ...room.state,
              phase: "ASSIGNING",
              wordObj: randomWord,
              imposterId: randomImposter,
              words: {},
              votes: {},
              currentSpeakerIdx: 0,
              timerStartedAt: Date.now(),
              scores: newScores,
              winner: null,
              rematch_requested_by: null,
              rematch_accepted_by: null,
            },
          })
          .eq("id", room.id);

        setTimeout(() => {
          updateRoomState({ phase: "SPEAKING", timerStartedAt: Date.now() });
        }, 5000);
      }
    };

    if (room?.state?.rematch_accepted_by && isHost) {
      handleRematchTransition();
    }
  }, [isHost, room, players, updateRoomState]);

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
              findOrCreateMatch().finally(() => setInternalSearching(false));
            }}
            className="flex-1 group relative p-8 bg-card border-4 border-red-500/50 rounded-[2rem] hover:scale-[1.02] transition-all overflow-hidden shadow-sm disabled:opacity-50"
          >
            <div className="text-3xl font-black italic text-foreground mb-2 text-center underline decoration-red-500">
              {internalSearching ? "SCANNING..." : "QUICK JOIN"}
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
                disabled={players.length < 3}
                onClick={startGame}
                className="px-8 py-4 bg-red-600 hover:bg-red-500 text-white font-black uppercase tracking-widest rounded-full transition-all disabled:opacity-30"
              >
                Launch Protocol
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {players.map((p) => (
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
    <div className="flex flex-col items-center gap-6 py-8 px-4 max-w-6xl mx-auto w-full min-h-screen">
      {/* Game Header */}
      <div className="w-full bg-card p-6 rounded-3xl border-4 border-border flex justify-between items-center shadow-lg relative">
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
        <div className="w-full bg-card border-4 border-red-500/20 p-8 rounded-[2.5rem] shadow-xl text-center relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-transparent via-red-500/50 to-transparent" />
          <div className="space-y-2">
            <span className="text-[10px] font-black text-red-500 uppercase tracking-[0.4em]">
              Confidential Protocol
            </span>
            <h3 className="text-4xl sm:text-6xl font-black italic text-foreground tracking-tighter uppercase">
              {isImposter ? "YOU ARE THE IMPOSTER" : "YOU ARE A CITIZEN"}
            </h3>
            <div className="mt-8 p-6 bg-muted rounded-2xl border-2 border-border inline-block">
              <span className="text-xs font-black text-gray-500 uppercase block mb-1">
                Target Concept
              </span>
              <span className="text-3xl font-black text-white uppercase tracking-widest">
                {isImposter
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
      {phase === "SPEAKING" && currentSpeaker && (
        <div className="w-full flex-1 flex flex-col items-center justify-center gap-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-black text-gray-500 uppercase tracking-widest">
              Currently Speaking
            </span>
            <div className="px-12 py-6 bg-white rounded-3xl text-black text-4xl font-black italic uppercase shadow-2xl scale-110">
              {currentSpeaker.username}
            </div>
          </div>

          {currentSpeaker.user_id === userId ? (
            <div className="w-full max-w-md space-y-4">
              <input
                value={localInput}
                onChange={(e) => setLocalInput(e.target.value)}
                placeholder="Give your 1-word clue..."
                className="w-full bg-card border-4 border-border rounded-2xl px-6 py-4 text-center font-black uppercase text-xl focus:border-red-500 outline-none"
              />
              <button
                onClick={submitWord}
                className="w-full py-4 bg-red-600 text-white font-black uppercase tracking-widest rounded-xl hover:bg-red-500"
              >
                Transmit Clue
              </button>
            </div>
          ) : (
            <p className="font-bold text-muted-foreground animate-pulse uppercase tracking-[0.3em]">
              Listening for signal...
            </p>
          )}
        </div>
      )}

      {/* Imposter Guess Phase */}
      {phase === "IMPOSTER_GUESS" && (
        <div className="w-full flex-1 flex flex-col items-center justify-center gap-8">
          <div className="text-center space-y-4">
            <h2 className="text-4xl font-black italic uppercase text-red-500">
              YOU HAVE BEEN COMPROMISED!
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
                className="w-full bg-card border-4 border-red-500 rounded-2xl px-6 py-4 text-center font-black uppercase text-2xl focus:ring-4 ring-red-500/20 outline-none"
              />
              <button
                onClick={() => {
                  if (
                    localInput.trim().toUpperCase() ===
                    room?.state?.wordObj?.word.toUpperCase()
                  ) {
                    updateRoomState({ phase: "RESULT", winner: "IMPOSTER" });
                  } else {
                    updateRoomState({ phase: "RESULT", winner: "CITIZENS" });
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
              <p className="font-black italic text-gray-500 uppercase tracking-widest">
                Waiting for Imposter&apos;s desperate move...
              </p>
            </div>
          )}
        </div>
      )}

      {/* Clue History (Persistent during Voting/Guess/Result) */}
      {(phase === "DISCUSSION" ||
        phase === "VOTING" ||
        phase === "IMPOSTER_GUESS" ||
        phase === "RESULT") && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 w-full mt-12 pb-24">
          {sortedPlayers.map((p) => (
            <div
              key={p.user_id}
              className={`p-6 rounded-3xl border-4 ${phase === "VOTING" ? "cursor-pointer hover:border-red-500" : "border-border"} ${room?.state?.votes?.[userId] === p.user_id ? "border-red-500 bg-red-500/10" : "bg-card"} ${room?.state?.imposterId === p.user_id && phase === "RESULT" ? "border-red-500 ring-4 ring-red-500/20" : ""}`}
              onClick={() =>
                phase === "VOTING" &&
                p.user_id !== userId &&
                castVote(p.user_id)
              }
            >
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] font-black text-gray-500 uppercase">
                  {p.username}
                </span>
                {room?.state?.imposterId === p.user_id &&
                  phase === "RESULT" && (
                    <span className="bg-red-500 text-white text-[8px] font-black px-2 py-0.5 rounded uppercase">
                      IMPOSTER
                    </span>
                  )}
              </div>
              <div className="text-xl font-black text-white underline decoration-nexus-cyan italic uppercase">
                {room?.state?.words?.[p.user_id] || "SILENT"}
              </div>
              {phase === "VOTING" &&
                p.user_id !== userId &&
                !room?.state?.votes?.[userId] && (
                  <div className="mt-4 text-[10px] font-black text-red-500 uppercase tracking-widest">
                    Click to Eject
                  </div>
                )}
              {room?.state?.votes?.[p.user_id] && phase === "VOTING" && (
                <div className="mt-2 flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  <span className="text-[8px] font-black text-green-500 uppercase">
                    Voted
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Result Phase */}
      {phase === "RESULT" && (
        <div className="w-full flex-1 flex flex-col items-center justify-center gap-8 text-center bg-card rounded-[3rem] border-8 border-border p-12 shadow-2xl relative overflow-hidden">
          <div className="absolute inset-0 bg-red-500/5 pointer-events-none" />
          <h2 className="text-5xl sm:text-8xl font-black italic tracking-tighter uppercase mb-4 relative z-10">
            {room?.state?.winner === "IMPOSTER"
              ? "IMPOSTER WINS"
              : "CITIZENS WIN"}
          </h2>
          <div className="space-y-4 relative z-10">
            <div className="text-2xl font-black text-gray-500 uppercase tracking-widest">
              Secret Word Was
            </div>
            <div className="text-6xl sm:text-7xl font-black text-nexus-cyan underline decoration-red-500">
              {room?.state?.wordObj?.word}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 relative z-10 w-full justify-center">
            {room?.rematch_requested_by &&
            room.rematch_requested_by !== userId ? (
              <div className="flex flex-col gap-4 bg-red-500/10 p-6 rounded-2xl border border-red-500/20 w-full max-w-sm">
                <p className="text-red-500 font-black uppercase tracking-widest text-sm">
                  Opponent Requests Rematch
                </p>
                <div className="flex gap-4">
                  <button
                    onClick={acceptRematch}
                    className="flex-1 px-8 py-3 bg-red-600 text-white font-black italic rounded-xl hover:scale-105 active:scale-95 transition-all uppercase tracking-widest text-sm"
                  >
                    Accept
                  </button>
                  <button
                    onClick={declineRematch}
                    className="flex-1 px-8 py-3 bg-white/5 border border-white/20 text-white font-black italic rounded-xl hover:bg-white/10 transition-all uppercase tracking-widest text-sm"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ) : room?.rematch_requested_by === userId ? (
              <div className="px-12 py-5 bg-muted/20 text-muted-foreground font-black italic rounded-2xl animate-pulse uppercase tracking-widest text-lg sm:text-xl text-center border border-border/50 w-full max-w-sm">
                Waiting for Ops...
              </div>
            ) : (
              <button
                onClick={requestRematch}
                className="px-12 py-5 bg-red-600 text-white font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all shadow-xl"
              >
                REQUEST REMATCH
              </button>
            )}

            <button
              onClick={handleExit}
              className="px-12 py-5 bg-foreground text-background font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all shadow-xl"
            >
              Exit to Lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
