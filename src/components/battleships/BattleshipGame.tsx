"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { supabase } from "@/lib/supabase";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  Ship,
  ShipType,
  SHIPS_CONFIG,
  isValidPlacement,
} from "@/lib/battleships/logic";
import { BattleshipBoard } from "./BattleshipBoard";
import { ShipDock } from "./ShipDock";

type GamePhase = "HUB" | "SEARCHING" | "PLACEMENT" | "BATTLE" | "RESULT";

export default function BattleshipGame() {
  const { user } = useAuth();
  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Guest";

  const [phase, setPhase] = useState<GamePhase>("HUB");
  const [onlinePlayers, setOnlinePlayers] = useState(0);
  const [gameId, setGameId] = useState<string | null>(null);
  const [opponentName, setOpponentName] = useState("");
  const [myTurn, setMyTurn] = useState<boolean>(false);
  const [scoreCounted, setScoreCounted] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [opponentLeft, setOpponentLeft] = useState(false);

  const [myShips, setMyShips] = useState<Ship[]>([]);
  const [myHits, setMyHits] = useState<{ r: number; c: number }[]>([]);
  const [myMisses, setMyMisses] = useState<{ r: number; c: number }[]>([]);

  const [oppHits, setOppHits] = useState<{ r: number; c: number }[]>([]);
  const [oppMisses, setOppMisses] = useState<{ r: number; c: number }[]>([]);
  const [oppShips, setOppShips] = useState<Ship[]>([]); // Track sunk enemy ships for radar explosions

  const [amIReady, setAmIReady] = useState(false);
  const [isOpponentReady, setIsOpponentReady] = useState(false);
  const [seriesScore, setSeriesScore] = useState({ me: 0, opponent: 0 });

  // Drag and drop state
  const [unplacedShips, setUnplacedShips] = useState<
    { type: ShipType; length: number; width: number }[]
  >([...SHIPS_CONFIG]);
  const [draggedShip, setDraggedShip] = useState<{
    type: ShipType;
    length: number;
    width: number;
  } | null>(null);
  const [isHorizontal, setIsHorizontal] = useState(true);

  const supabaseMissing =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const resetGameLocally = useCallback(() => {
    setMyShips([]);
    setMyHits([]);
    setMyMisses([]);
    setOppHits([]);
    setOppMisses([]);
    setAmIReady(false);
    setIsOpponentReady(false);
    setScoreCounted(false);
    setOpponentLeft(false);
    setPhase("PLACEMENT");
    setUnplacedShips([...SHIPS_CONFIG]);
    setDraggedShip(null);
    setIsHorizontal(true);
  }, []);

  // Presence Tracking
  useEffect(() => {
    if (supabaseMissing) return;
    const channel = supabase.channel("battleships-presence", {
      config: { presence: { key: username || "anonymous" } },
    });
    channel
      .on("presence", { event: "sync" }, () =>
        setOnlinePlayers(Object.keys(channel.presenceState()).length)
      )
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            online_at: new Date().toISOString(),
            isSearching: false,
          });
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabaseMissing, username]);

  // Update presence when phase changes to SEARCHING
  useEffect(() => {
    if (supabaseMissing) return;
    const channel = supabase.channel("battleships-presence");
    if (phase === "SEARCHING") {
      channel.track({
        online_at: new Date().toISOString(),
        isSearching: true,
      });
    } else {
      channel.track({
        online_at: new Date().toISOString(),
        isSearching: false,
      });
    }
  }, [phase, supabaseMissing]);

  // Detect when player leaves page without clicking exit button
  const disconnectRef = useRef({ gameId, phase, username });
  useEffect(() => {
    disconnectRef.current = { gameId, phase, username };
  }, [gameId, phase, username]);

  useEffect(() => {
    const handleDisconnect = () => {
      const { gameId: id, phase: p, username: u } = disconnectRef.current;
      if (id && !supabaseMissing && p !== "HUB") {
        supabase.channel(id).send({
          type: "broadcast",
          event: "player_left",
          payload: { username: u },
        });
      }
    };

    window.addEventListener("beforeunload", handleDisconnect);
    return () => {
      window.removeEventListener("beforeunload", handleDisconnect);
      // Only broadcast on actual unmount (browser tab close or SPA navigation)
      handleDisconnect();
    };
  }, [supabaseMissing]);

  // Matchmaking
  useEffect(() => {
    if (phase !== "SEARCHING" || supabaseMissing || !!gameId) return;
    const channel = supabase.channel("battleships-matchmaking");
    channel
      .on("broadcast", { event: "match" }, ({ payload }) => {
        if (payload.opponent === username) {
          setGameId(payload.gameId);
          setOpponentName(payload.inviter);
          setMyTurn(false);
          setPhase("PLACEMENT");
        }
      })
      .on("broadcast", { event: "search" }, ({ payload }) => {
        // Only respond if I am also searching
        if (payload.username !== username && phase === "SEARCHING") {
          const id = payload.channelId;
          setGameId(id);
          setOpponentName(payload.username);
          setMyTurn(true);
          setPhase("PLACEMENT");
          channel.send({
            type: "broadcast",
            event: "match",
            payload: {
              gameId: id,
              opponent: payload.username,
              inviter: username,
            },
          });
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED")
          channel.send({
            type: "broadcast",
            event: "search",
            payload: {
              username,
              channelId: `bs-${Math.random().toString(36).substr(2, 9)}`,
            },
          });
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [phase, gameId, supabaseMissing, username]);

  // Online Listeners
  useEffect(() => {
    if (!gameId || supabaseMissing) return;
    const channel = supabase.channel(gameId);
    channel
      .on("broadcast", { event: "ready" }, () => setIsOpponentReady(true))
      .on("broadcast", { event: "fire" }, ({ payload }) => {
        const { r, c } = payload;

        setMyShips((prev) => {
          const newShips = [...prev];
          const hitShipIndex = newShips.findIndex((s) =>
            s.positions.some((p) => p.r === r && p.c === c)
          );

          if (hitShipIndex !== -1) {
            const hitShip = { ...newShips[hitShipIndex] }; // Clone ship
            // One-hit sink
            hitShip.hits = hitShip.positions.length;
            hitShip.sunk = true;
            newShips[hitShipIndex] = hitShip;

            // Update hits overlay
            setOppHits((hits) => {
              const newHits = [...hits];
              hitShip.positions.forEach((pos) => {
                if (!newHits.some((h) => h.r === pos.r && h.c === pos.c)) {
                  newHits.push(pos);
                }
              });
              return newHits;
            });

            // Play sunk sound
            const audio = new Audio("/BattleshipSunk.mp3");
            audio.volume = 0.5;
            audio.play().catch(() => {});

            // Send result
            channel.send({
              type: "broadcast",
              event: "result",
              payload: {
                r,
                c,
                hit: true,
                sunk: true,
                type: hitShip.type,
                positions: hitShip.positions,
              },
            });
          } else {
            setOppMisses((m) => [...m, { r, c }]);
            channel.send({
              type: "broadcast",
              event: "result",
              payload: { r, c, hit: false },
            });
          }
          setMyTurn(true);
          return newShips;
        });
      })
      .on("broadcast", { event: "result" }, ({ payload }) => {
        if (payload.hit) {
          if (payload.sunk && payload.positions) {
            // Play sunk sound effect
            const audio = new Audio("/BattleshipSunk.mp3");
            audio.volume = 0.5;
            audio.play().catch(() => {});

            // Reveal entire ship
            setMyHits((h) => {
              const newHits = [...h];
              payload.positions.forEach((pos: { r: number; c: number }) => {
                if (
                  !newHits.some(
                    (exist) => exist.r === pos.r && exist.c === pos.c
                  )
                ) {
                  newHits.push(pos);
                }
              });
              return newHits;
            });

            // Add to oppShips for radar visibility/explosion
            setOppShips((prev) => [
              ...prev,
              {
                type: payload.type,
                positions: payload.positions,
                hits: payload.positions.length,
                sunk: true,
              } as Ship,
            ]);
          } else {
            setMyHits((h) => [...h, { r: payload.r, c: payload.c }]);
          }
        } else {
          setMyMisses((m) => [...m, { r: payload.r, c: payload.c }]);
        }
      })
      .on("broadcast", { event: "game_over" }, () => {
        setPhase("RESULT");
      })
      .on("broadcast", { event: "player_left" }, () => {
        setOpponentLeft(true);
      })
      .on("broadcast", { event: "rematch_request" }, () =>
        setIsOpponentReady(true)
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [gameId, supabaseMissing]);

  // Win condition check
  useEffect(() => {
    if (
      phase === "BATTLE" &&
      myShips.length > 0 &&
      myShips.every((s) => s.sunk)
    ) {
      const timer = setTimeout(() => {
        setPhase("RESULT");
        if (gameId)
          supabase
            .channel(gameId)
            .send({ type: "broadcast", event: "game_over" });
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [myShips, phase, gameId]);

  // Score Tracking for Battleships
  useEffect(() => {
    if (phase === "RESULT" && !scoreCounted) {
      const timer = setTimeout(() => {
        setScoreCounted(true);
        // We need to know who won.
        // If myShips are all sunk, opponent won.
        if (myShips.every((s) => s.sunk)) {
          setSeriesScore((prev) => ({ ...prev, opponent: prev.opponent + 1 }));
        } else {
          setSeriesScore((prev) => ({ ...prev, me: prev.me + 1 }));
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [phase, myShips, scoreCounted]);

  const confirmLeave = () => {
    // Clean up channels first
    if (gameId && !supabaseMissing) {
      supabase.channel(gameId).send({
        type: "broadcast",
        event: "player_left",
        payload: { username },
      });
      supabase.removeChannel(supabase.channel(gameId));
    }

    // Reset all state
    setGameId(null);
    setOpponentName("");
    resetGameLocally();
    setSeriesScore({ me: 0, opponent: 0 });
    setShowLeaveConfirm(false);
    setOpponentLeft(false);
    setUnplacedShips([...SHIPS_CONFIG]);
    setDraggedShip(null);
    setIsHorizontal(true);
    setAmIReady(false);
    setIsOpponentReady(false);

    // Set phase to HUB last to ensure it sticks
    setTimeout(() => setPhase("HUB"), 0);
  };

  const handleDragStart = (
    shipType: ShipType,
    length: number,
    width: number
  ) => {
    setDraggedShip({ type: shipType, length, width });
  };

  const handleShipDrop = (
    r: number,
    c: number,
    shipType: ShipType,
    length: number,
    width: number,
    horizontal: boolean
  ): boolean => {
    if (!isValidPlacement(myShips, r, c, length, width, horizontal)) {
      setDraggedShip(null);
      return false;
    }

    const positions: { r: number; c: number }[] = [];
    for (let w = 0; w < width; w++) {
      for (let l = 0; l < length; l++) {
        positions.push({
          r: horizontal ? r + w : r + l,
          c: horizontal ? c + l : c + w,
        });
      }
    }

    const newShip: Ship = {
      type: shipType,
      length,
      width,
      positions,
      hits: 0,
      sunk: false,
      horizontal,
    };

    setMyShips((prev) => [...prev, newShip]);
    setUnplacedShips((prev) => {
      const idx = prev.findIndex(
        (s) => s.type === shipType && s.length === length && s.width === width
      );
      if (idx !== -1) {
        const updated = [...prev];
        updated.splice(idx, 1);
        return updated;
      }
      return prev;
    });
    setDraggedShip(null);
    return true;
  };

  const handleShipSelect = (
    shipType: ShipType,
    length: number,
    width: number
  ) => {
    // If clicking same ship, toggle off
    if (
      draggedShip?.type === shipType &&
      draggedShip.length === length &&
      draggedShip.width === width
    ) {
      setDraggedShip(null);
    } else {
      setDraggedShip({ type: shipType, length, width });
    }
  };

  const handleFire = (r: number, c: number) => {
    if (!myTurn || phase !== "BATTLE") return;
    if (
      myHits.some((h) => h.r === r && h.c === c) ||
      myMisses.some((m) => m.r === r && m.c === c)
    )
      return;

    setMyTurn(false);
    if (gameId)
      supabase
        .channel(gameId)
        .send({ type: "broadcast", event: "fire", payload: { r, c } });
  };

  const handleReady = () => {
    if (myShips.length === SHIPS_CONFIG.length) {
      setAmIReady(true);
      if (gameId)
        supabase.channel(gameId).send({ type: "broadcast", event: "ready" });
    }
  };

  useEffect(() => {
    if (amIReady && isOpponentReady && phase === "PLACEMENT") {
      const timer = setTimeout(() => {
        setPhase("BATTLE");
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [amIReady, isOpponentReady, phase]);

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
        <div className="text-center space-y-4">
          <h1 className="text-5xl font-black bg-linear-to-r from-blue-500 to-cyan-500 bg-clip-text text-transparent italic tracking-tighter">
            BATTLESHIPS
          </h1>
          <p className="text-gray-400 font-medium italic">
            Command your fleet. Rule the deep.
          </p>
        </div>
        <button
          onClick={() => {
            setPhase("SEARCHING");
            setGameId(null);
            setSeriesScore({ me: 0, opponent: 0 });
          }}
          disabled={!user}
          className={`px-12 py-6 rounded-2xl border transition-all text-left group ${
            user
              ? "bg-white/5 border-white/10 hover:border-nexus-blue/50 hover:bg-white/10 shadow-lg"
              : "bg-black/40 opacity-50 cursor-not-allowed"
          }`}
        >
          <div className="text-nexus-blue font-black text-2xl mb-1 italic">
            ONLINE BATTLE
          </div>
          <div className="text-gray-500 text-xs font-bold uppercase tracking-widest">
            {user ? "Find an Opponent" : "Login to Command"}
          </div>
        </button>
        <Link
          href="/"
          className="text-gray-500 hover:text-white transition-colors text-sm font-bold mt-4"
        >
          Return to Hub
        </Link>

        <div className="flex items-center gap-2 px-4 py-2 bg-nexus-blue/5 border border-nexus-blue/20 rounded-full mt-4">
          <div className="h-1.5 w-1.5 rounded-full bg-nexus-blue animate-pulse" />
          <span className="text-[10px] text-nexus-blue font-black uppercase tracking-widest">
            {onlinePlayers} CAPTAINS ONLINE
          </span>
        </div>
      </div>
    );
  }

  if (phase === "SEARCHING") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
        <div className="w-full max-w-md h-[400px] flex flex-col items-center justify-center bg-white/5 border border-white/10 rounded-3xl gap-6">
          <div className="relative">
            <div className="h-24 w-24 border-4 border-nexus-blue/20 border-t-nexus-blue rounded-full animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-12 w-12 bg-nexus-blue/20 rounded-full animate-pulse" />
            </div>
          </div>
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-black text-white italic uppercase">
              MATCHING CAPTAINS...
            </h3>
            <p className="text-gray-500 text-sm font-bold uppercase tracking-widest">
              Scanning for incoming fleet
            </p>
          </div>
        </div>
        <button
          onClick={() => setPhase("HUB")}
          className="text-gray-500 hover:text-white font-bold uppercase tracking-widest text-[10px]"
        >
          Cancel Mission
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 items-center max-w-[1400px] mx-auto w-full px-6">
      {/* Header */}
      <div className="w-full flex justify-between items-center">
        <button
          onClick={() => setShowLeaveConfirm(true)}
          className="text-gray-500 hover:text-white transition-colors text-sm font-bold flex items-center gap-2"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>{" "}
          Abandon Ship
        </button>

        <div className="flex flex-col items-center">
          <div className="flex items-center gap-4 bg-white/5 px-6 py-2 rounded-2xl border border-white/10 shadow-xl backdrop-blur-md">
            <div className="flex flex-col items-center">
              <span className="text-[10px] text-gray-500 font-black uppercase tracking-widest">
                YOU
              </span>
              <span className="text-xl font-black text-nexus-blue italic">
                {seriesScore.me}
              </span>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div className="text-xs font-black text-white/20 italic tracking-tighter uppercase">
              SERIES
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div className="flex flex-col items-center">
              <span className="text-[10px] text-gray-500 font-black uppercase tracking-widest">
                {opponentName || "OPP"}
              </span>
              <span className="text-xl font-black text-red-500 italic">
                {seriesScore.opponent}
              </span>
            </div>
          </div>
          {opponentLeft && (
            <span className="text-[10px] text-red-500 font-bold uppercase mt-1 animate-pulse">
              Opponent Disconnected!
            </span>
          )}
        </div>

        <div className="text-xs font-black text-nexus-blue bg-nexus-blue/10 px-4 py-1.5 rounded-full border border-nexus-blue/30 uppercase tracking-widest">
          Cap: {opponentName || "Matching..."}
        </div>
      </div>

      <div className="w-full flex flex-col md:flex-row gap-8 items-center justify-center min-h-[500px] relative p-8 bg-nexus-dark/50 rounded-[3rem] border border-white/5 shadow-2xl overflow-hidden">
        {phase === "PLACEMENT" && (
          <div className="flex flex-col md:flex-row items-start gap-8 animate-in fade-in zoom-in duration-500 w-full max-w-6xl">
            <div className="flex flex-col items-center gap-6 flex-1">
              <div className="text-center">
                <h2 className="text-3xl font-black italic tracking-tighter text-white uppercase">
                  FLEET PLACEMENT
                </h2>
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-2">
                  Drag ships from the dock to deploy
                </p>
              </div>
              <BattleshipBoard
                ships={myShips}
                hits={oppHits}
                misses={oppMisses}
                isPlacementMode={true}
                onShipDrop={handleShipDrop}
                draggedShip={draggedShip}
                isHorizontal={isHorizontal}
              />
              <div className="flex gap-4">
                <button
                  onClick={() => setIsHorizontal(!isHorizontal)}
                  className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-black uppercase hover:bg-white/10 transition-all"
                >
                  Rotate: {isHorizontal ? "Horizontal" : "Vertical"}
                </button>
                <button
                  onClick={handleReady}
                  disabled={myShips.length < 5 || amIReady}
                  className={`px-10 py-3 rounded-xl text-xs font-black uppercase transition-all ${
                    amIReady
                      ? "bg-nexus-green/20 text-nexus-green border border-nexus-green/50"
                      : myShips.length < 5
                      ? "bg-gray-700/50 text-gray-500 border border-gray-700 cursor-not-allowed"
                      : "bg-nexus-blue text-white hover:scale-105 border border-nexus-blue/50"
                  }`}
                >
                  {amIReady ? "✓ Ready" : "Deploy Fleet"}
                </button>
              </div>
            </div>
            <ShipDock
              unplacedShips={unplacedShips}
              onDragStart={handleDragStart}
              onSelect={handleShipSelect}
              selectedShip={draggedShip}
            />
          </div>
        )}

        {phase === "BATTLE" && (
          <div className="flex flex-col xl:flex-row gap-16 items-start justify-center w-full animate-in slide-in-from-bottom duration-700">
            <div className="flex flex-col items-center gap-6 group flex-1">
              <div className="text-xs font-black text-nexus-blue italic uppercase tracking-widest flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-nexus-blue animate-pulse" />{" "}
                ENEMY RADAR
              </div>
              <BattleshipBoard
                ships={oppShips}
                hits={myHits}
                misses={myMisses}
                onCellClick={handleFire}
                showShips={false}
                disabled={!myTurn}
              />
              {myTurn ? (
                <div className="px-6 py-2 bg-nexus-blue text-white text-[10px] font-black rounded-lg animate-pulse uppercase tracking-widest">
                  YOUR TURN TO FIRE
                </div>
              ) : (
                <div className="px-6 py-2 bg-white/5 text-gray-500 text-[10px] font-black rounded-lg uppercase tracking-widest">
                  AWAITING ENEMY SALVO
                </div>
              )}
            </div>

            <div className="flex flex-col items-center gap-6 flex-1">
              <div className="text-xs font-black text-gray-500 italic uppercase tracking-widest flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-gray-500" /> YOUR FLEET
              </div>
              <BattleshipBoard
                ships={myShips}
                hits={oppHits}
                misses={oppMisses}
                disabled={true}
                showShips={true}
              />
            </div>
          </div>
        )}

        {opponentLeft && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center z-50 animate-in fade-in duration-300">
            <div className="bg-white/5 border border-white/10 p-12 rounded-3xl flex flex-col items-center gap-6 shadow-2xl">
              <div className="text-6xl animate-bounce">📡</div>
              <div className="text-center space-y-2">
                <h3 className="text-2xl font-black text-white italic uppercase">
                  Connection Lost
                </h3>
                <p className="text-gray-500 text-sm font-bold uppercase tracking-widest">
                  Your opponent has abandoned the sector
                </p>
              </div>
              <button
                onClick={confirmLeave}
                className="px-8 py-3 bg-red-500 text-white font-black rounded-xl hover:bg-red-600 transition-colors uppercase text-sm"
              >
                Return to Hub
              </button>
            </div>
          </div>
        )}

        {phase === "RESULT" && (
          <div className="absolute inset-0 bg-black/90 backdrop-blur-3xl flex flex-col items-center justify-center z-50 animate-in fade-in duration-500">
            <h2
              className={`text-7xl font-black italic tracking-tighter mb-4 ${
                myShips.every((s) => s.sunk)
                  ? "text-red-500"
                  : "text-nexus-cyan"
              }`}
            >
              {myShips.every((s) => s.sunk) ? "FLEET SUNK" : "VICTORY"}
            </h2>
            <button
              onClick={resetGameLocally}
              className="px-10 py-4 bg-white text-black font-black rounded-2xl hover:scale-110 active:scale-95 transition-all text-lg shadow-2xl"
            >
              RE-DEPLOY
            </button>
          </div>
        )}

        {/* Leave Confirmation & Opponent Left Modals */}
        <AnimatePresence>
          {showLeaveConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-nexus-dark border border-white/10 p-8 rounded-[2rem] max-w-sm w-full text-center shadow-2xl"
              >
                <h3 className="text-2xl font-black text-white mb-4 italic">
                  ABANDON MISSION?
                </h3>
                <p className="text-gray-400 text-sm mb-8 font-medium">
                  Your fleet will be lost and your rank in this series will
                  reset.
                </p>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={confirmLeave}
                    className="w-full py-4 bg-red-500 text-white font-black rounded-xl hover:bg-red-600 transition-colors uppercase tracking-widest"
                  >
                    Yes, Finalize Leave
                  </button>
                  <button
                    onClick={() => setShowLeaveConfirm(false)}
                    className="w-full py-4 bg-white/5 text-white font-black rounded-xl border border-white/10 hover:bg-white/10 transition-colors uppercase tracking-widest"
                  >
                    Cancel
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {opponentLeft && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-nexus-dark border border-nexus-blue/30 p-8 rounded-[2rem] max-w-sm w-full text-center shadow-2xl"
              >
                <div className="h-16 w-16 bg-nexus-blue/20 rounded-full flex items-center justify-center mx-auto mb-6 text-nexus-blue italic font-black text-2xl">
                  !
                </div>
                <h3 className="text-2xl font-black text-white mb-4 italic uppercase tracking-tighter">
                  Fleet Disconnected
                </h3>
                <p className="text-gray-400 text-sm mb-8 font-medium">
                  {opponentName} has abandoned the waters.
                </p>
                <button
                  onClick={confirmLeave}
                  className="w-full py-4 bg-nexus-blue text-white font-black rounded-xl hover:scale-105 transition-transform uppercase tracking-widest leading-none"
                >
                  Return to Base
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
