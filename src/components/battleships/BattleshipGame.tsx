"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useSupabaseGame } from "@/lib/multiplayer/useSupabaseGame";
import { BattleshipBoard } from "./BattleshipBoard";
import {
  Ship,
  SHIPS_CONFIG,
  isValidPlacement,
  generateShipPositions,
  ShipType,
} from "@/lib/battleships/logic";
import { ShipDock } from "./ShipDock";
import { motion } from "framer-motion";

type GamePhase = "HUB" | "SEARCHING" | "PLACEMENT" | "BATTLE" | "RESULT";
type GameMode = "CPU" | "ONLINE" | null;

interface BattleshipRoomState extends Record<string, unknown> {
  myTurnUserId: string | null;
  hits: Record<string, { r: number; c: number }[]>;
  misses: Record<string, { r: number; c: number }[]>;
  scores: Record<string, number>;
}

import { getPersistentGuestId } from "@/lib/multiplayer/identity";

export default function BattleshipGame() {
  const { user } = useAuth();
  const [userId] = useState(() => user?.id || getPersistentGuestId());
  const username = useMemo(() => {
    return (
      user?.user_metadata?.username ||
      user?.email?.split("@")[0] ||
      `Guest ${userId.split("-").pop()?.substring(0, 4).toUpperCase()}`
    );
  }, [user, userId]);

  const [mode, setMode] = useState<GameMode>(null);

  // Local State
  const [localMyShips, setLocalMyShips] = useState<Ship[]>([]);
  const [localCpuShips, setLocalCpuShips] = useState<Ship[]>([]);
  const [localMyHits, setLocalMyHits] = useState<{ r: number; c: number }[]>(
    [],
  );
  const [localMyMisses, setLocalMyMisses] = useState<
    { r: number; c: number }[]
  >([]);
  const [localCpuHits, setLocalCpuHits] = useState<{ r: number; c: number }[]>(
    [],
  );
  const [localCpuMisses, setLocalCpuMisses] = useState<
    { r: number; c: number }[]
  >([]);
  const [localIsMyTurn, setLocalIsMyTurn] = useState(true);
  const [localPhase, setLocalPhase] = useState<GamePhase>("HUB");

  // Multiplayer
  const {
    room: dbRoom,
    players: dbPlayers,
    onlineCount,
    findOrCreateMatch,
    joinOrCreateRoom,
    updateRoomState,
    setPlayerMetadata,
  } = useSupabaseGame<BattleshipRoomState, { ships: Ship[] }>(
    "battleships",
    userId,
    username,
  );

  const [internalSearching, setInternalSearching] = useState(false);

  // Derived
  const phase = useMemo<GamePhase>(() => {
    if (mode === "CPU") return localPhase;
    if (mode === "ONLINE") {
      if (!dbRoom) return internalSearching ? "SEARCHING" : "HUB";
      if (dbPlayers.length < 2) return "SEARCHING";
      if (dbRoom.status === "LOBBY") return "PLACEMENT";
      if (dbRoom.status === "PLAYING") return "BATTLE";
      return "RESULT";
    }
    return "HUB";
  }, [mode, localPhase, dbRoom, internalSearching, dbPlayers.length]);

  const opponent = useMemo(() => {
    if (mode !== "ONLINE") return null;
    return dbPlayers.find((p) => p.user_id !== userId) || null;
  }, [mode, dbPlayers, userId]);

  const unplacedShips = useMemo(() => {
    const ships =
      mode === "CPU"
        ? localMyShips
        : dbPlayers.find((p) => p.user_id === userId)?.metadata?.ships || [];

    const placedTypesCount: Record<string, number> = {};
    ships.forEach((s) => {
      placedTypesCount[s.type] = (placedTypesCount[s.type] || 0) + 1;
    });

    const unplaced: typeof SHIPS_CONFIG = [];
    const configCounts: Record<string, number> = {};
    SHIPS_CONFIG.forEach((config) => {
      configCounts[config.type] = (configCounts[config.type] || 0) + 1;
      if (configCounts[config.type] > (placedTypesCount[config.type] || 0)) {
        unplaced.push(config);
      }
    });
    return unplaced;
  }, [mode, localMyShips, dbPlayers, userId]);

  const [draggedShip, setDraggedShip] = useState<{
    type: ShipType;
    length: number;
    width: number;
  } | null>(null);
  const [isHorizontal, setIsHorizontal] = useState(true);

  // Online Derived States
  const myShips = useMemo(() => {
    if (mode === "CPU") return localMyShips;
    return dbPlayers.find((p) => p.user_id === userId)?.metadata?.ships || [];
  }, [mode, localMyShips, dbPlayers, userId]);

  const oppShips = useMemo(() => {
    if (mode === "CPU") return localCpuShips;
    return opponent?.metadata?.ships || [];
  }, [mode, localCpuShips, opponent]);

  const myHits = useMemo(() => {
    if (mode === "CPU") return localMyHits;
    return dbRoom?.state?.hits?.[userId] || [];
  }, [mode, localMyHits, dbRoom?.state?.hits, userId]);

  const myMisses = useMemo(() => {
    if (mode === "CPU") return localMyMisses;
    return dbRoom?.state?.misses?.[userId] || [];
  }, [mode, localMyMisses, dbRoom?.state?.misses, userId]);

  const oppHits = useMemo(() => {
    if (mode === "CPU") return localCpuHits;
    return dbRoom?.state?.hits?.[opponent?.user_id || ""] || [];
  }, [mode, localCpuHits, dbRoom?.state?.hits, opponent]);

  const oppMisses = useMemo(() => {
    if (mode === "CPU") return localCpuMisses;
    return dbRoom?.state?.misses?.[opponent?.user_id || ""] || [];
  }, [mode, localCpuMisses, dbRoom?.state?.misses, opponent]);

  const isMyTurn = useMemo(() => {
    if (mode === "CPU") return localIsMyTurn;
    if (!dbRoom?.state?.myTurnUserId) return dbRoom?.host_id === userId;
    return dbRoom.state.myTurnUserId === userId;
  }, [mode, localIsMyTurn, dbRoom, userId]);

  const generateRandomBoard = useCallback((): Ship[] => {
    const ships: Ship[] = [];
    for (const config of SHIPS_CONFIG) {
      let placed = false;
      while (!placed) {
        const r = Math.floor(Math.random() * 10);
        const c = Math.floor(Math.random() * 10);
        const h = Math.random() > 0.5;
        if (isValidPlacement(ships, r, c, config.length, config.width, h)) {
          ships.push({
            ...config,
            positions: generateShipPositions(
              r,
              c,
              config.length,
              config.width,
              h,
            ),
            hits: 0,
            sunk: false,
            horizontal: h,
          });
          placed = true;
        }
      }
    }
    return ships;
  }, []);

  const handleShipDrop = useCallback(
    (
      r: number,
      c: number,
      type: ShipType,
      length: number,
      width: number,
      horizontal: boolean,
    ) => {
      const ships = myShips;

      if (!isValidPlacement(ships, r, c, length, width, horizontal))
        return false;

      const newShip: Ship = {
        type,
        length,
        width,
        positions: generateShipPositions(r, c, length, width, horizontal),
        hits: 0,
        sunk: false,
        horizontal,
      };

      const newShips = [...ships, newShip];

      if (mode === "CPU") {
        setLocalMyShips(newShips);
        if (newShips.length === SHIPS_CONFIG.length) {
          const cpuShips = generateRandomBoard();
          setLocalCpuShips(cpuShips);
          setLocalPhase("BATTLE");
        }
      } else {
        setPlayerMetadata({ ships: newShips });
      }

      // Clear dragging state after placement
      setDraggedShip(null);
      return true;
    },
    [mode, myShips, generateRandomBoard, setPlayerMetadata],
  );

  const cpuAttack = useCallback(() => {
    if (localIsMyTurn || localPhase !== "BATTLE") return;

    let r: number, c: number;
    do {
      r = Math.floor(Math.random() * 10);
      c = Math.floor(Math.random() * 10);
    } while (
      localCpuHits.some((h) => h.r === r && h.c === c) ||
      localCpuMisses.some((m) => m.r === r && m.c === c)
    );

    let hit = false;
    const newMyShips = localMyShips.map((s) => {
      if (s.positions.some((p) => p.r === r && p.c === c)) {
        hit = true;
        const updatedHits = s.hits + 1;
        const sunk = updatedHits === s.positions.length;
        return { ...s, hits: updatedHits, sunk };
      }
      return s;
    });

    if (hit) {
      setLocalCpuHits((prev) => [...prev, { r, c }]);
      setLocalMyShips(newMyShips);
      if (newMyShips.every((s) => s.sunk)) setLocalPhase("RESULT");
    } else {
      setLocalCpuMisses((prev) => [...prev, { r, c }]);
      setLocalIsMyTurn(true);
    }
  }, [localCpuHits, localCpuMisses, localMyShips, localIsMyTurn, localPhase]);

  useEffect(() => {
    if (mode === "CPU" && !localIsMyTurn && localPhase === "BATTLE") {
      const timer = setTimeout(cpuAttack, 1000);
      return () => clearTimeout(timer);
    }
  }, [mode, localIsMyTurn, localPhase, cpuAttack]);

  const handleAttack = useCallback(
    (r: number, c: number) => {
      if (phase !== "BATTLE" || !isMyTurn) return;

      if (mode === "CPU") {
        if (
          myHits.some((h) => h.r === r && h.c === c) ||
          myMisses.some((m) => m.r === r && m.c === c)
        )
          return;

        let hit = false;
        const newCpuShips = oppShips.map((s) => {
          if (s.positions.some((p) => p.r === r && p.c === c)) {
            hit = true;
            const updatedHits = s.hits + 1;
            const sunk = updatedHits === s.positions.length;
            return { ...s, hits: updatedHits, sunk };
          }
          return s;
        });

        if (hit) {
          setLocalMyHits((prev) => [...prev, { r, c }]);
          setLocalCpuShips(newCpuShips);
          if (newCpuShips.every((s) => s.sunk)) setLocalPhase("RESULT");
        } else {
          setLocalMyMisses((prev) => [...prev, { r, c }]);
          setLocalIsMyTurn(false);
        }
      } else {
        // ONLINE ATTACK
        if (!opponent || !dbRoom) return;
        if (
          myHits.some((h) => h.r === r && h.c === c) ||
          myMisses.some((m) => m.r === r && m.c === c)
        )
          return;

        let hit = false;
        const oppCurrentShips = oppShips;
        const hitShipIdx = oppCurrentShips.findIndex((s) =>
          s.positions.some((p) => p.r === r && p.c === c),
        );

        if (hitShipIdx !== -1) {
          hit = true;
        }

        const newHits = [...myHits, { r, c }];
        const newMisses = [...myMisses, { r, c }];

        const nextTurnUserId = hit ? userId : opponent.user_id;

        updateRoomState({
          hits: {
            ...dbRoom.state?.hits,
            [userId]: hit ? newHits : myHits,
          },
          misses: {
            ...dbRoom.state?.misses,
            [userId]: hit ? myMisses : newMisses,
          },
          myTurnUserId: nextTurnUserId,
        });

        // Check for Win condition (Online)
        if (hit) {
          // Calculate total hits needed
          const totalTargetHits = oppCurrentShips.reduce(
            (acc, s) => acc + s.length,
            0,
          );
          if (newHits.length >= totalTargetHits) {
            // Check if all ships are actually sunk by checking every position
            const allPositions = oppCurrentShips.flatMap((s) => s.positions);
            const allHit = allPositions.every((pos) =>
              newHits.some((h) => h.r === pos.r && h.c === pos.c),
            );
            if (allHit) {
              updateRoomState({
                status: "FINISHED",
                winnerId: userId,
              });
            }
          }
        }
      }
    },
    [
      phase,
      isMyTurn,
      mode,
      myHits,
      myMisses,
      oppShips,
      opponent,
      dbRoom,
      userId,
      updateRoomState,
    ],
  );

  // Online Phase Transition: Host checks if both players ready
  useEffect(() => {
    if (
      mode === "ONLINE" &&
      dbRoom?.status === "LOBBY" &&
      dbRoom.host_id === userId &&
      dbPlayers.length === 2
    ) {
      const allReady = dbPlayers.every(
        (p) =>
          p.metadata?.ships && p.metadata.ships.length === SHIPS_CONFIG.length,
      );

      if (allReady) {
        // Initialize room state for battle
        updateRoomState({
          status: "PLAYING",
          myTurnUserId: dbRoom.host_id,
          hits: { [dbPlayers[0].user_id]: [], [dbPlayers[1].user_id]: [] },
          misses: { [dbPlayers[0].user_id]: [], [dbPlayers[1].user_id]: [] },
          scores: { [dbPlayers[0].user_id]: 0, [dbPlayers[1].user_id]: 0 },
        });
      }
    }
  }, [mode, dbRoom, dbPlayers, userId, updateRoomState]);

  // Initialize scores
  useEffect(() => {
    if (
      dbRoom &&
      mode === "ONLINE" &&
      dbPlayers.length === 2 &&
      !dbRoom.state?.scores &&
      dbRoom.host_id === userId
    ) {
      updateRoomState({
        scores: {
          [dbPlayers[0].user_id]: 0,
          [dbPlayers[1].user_id]: 0,
        },
      });
    }
  }, [dbRoom, mode, dbPlayers, userId, updateRoomState]);

  if (phase === "HUB") {
    return (
      <div className="flex flex-col items-center gap-12 py-24 bg-background min-h-[85vh]">
        <motion.h1
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-9xl font-black italic tracking-tighter text-foreground uppercase"
        >
          BATTLESHIPS
        </motion.h1>

        {!mode ? (
          <div className="flex flex-col sm:flex-row gap-6 sm:gap-12 w-full max-w-4xl px-4">
            <button
              onClick={() => {
                setMode("CPU");
                setLocalPhase("PLACEMENT");
              }}
              className="group relative flex-1 p-8 sm:px-20 sm:py-12 bg-card border-4 border-kid-blue rounded-2xl sm:rounded-[3rem] hover:scale-[1.02] transition-all font-black text-2xl sm:text-4xl italic text-kid-blue overflow-hidden shadow-xl"
            >
              <div className="absolute inset-0 bg-linear-to-tr from-nexus-cyan/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10 text-center">VS CPU</div>
              <div className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest mt-2 relative z-10 text-center">
                Neural Strike Mode
              </div>
            </button>
            <button
              onClick={() => setMode("ONLINE")}
              className="group relative flex-1 p-8 sm:px-20 sm:py-12 bg-card border-4 border-kid-purple rounded-2xl sm:rounded-[3rem] hover:scale-[1.02] transition-all font-black text-2xl sm:text-4xl italic text-kid-purple overflow-hidden shadow-xl"
            >
              <div className="absolute inset-0 bg-linear-to-tr from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10 text-center">ONLINE</div>
              <div className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest mt-2 relative z-10 text-center">
                {onlineCount} Comm Chans Active
              </div>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-6 sm:gap-8 w-full max-w-4xl px-4">
            <div className="flex flex-col sm:flex-row gap-6 sm:gap-8">
              {/* Quick Play */}
              <button
                onClick={() => {
                  setInternalSearching(true);
                  findOrCreateMatch().then(() => setInternalSearching(false));
                }}
                className="flex-1 group relative p-6 sm:p-8 bg-blue-600/10 border border-blue-500/20 rounded-2xl sm:rounded-[2rem] hover:bg-blue-600/20 hover:border-blue-500/50 transition-all text-center sm:text-left overflow-hidden"
              >
                <div className="text-2xl sm:text-3xl font-black italic text-blue-500 mb-2 text-center uppercase">
                  QUICK PLAY
                </div>
                <div className="text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-widest text-center">
                  {onlineCount} Nodes Active
                </div>
              </button>

              {/* Private Room */}
              <button
                onClick={() => {
                  const code = Math.random()
                    .toString(36)
                    .substring(2, 7)
                    .toUpperCase();
                  joinOrCreateRoom(code);
                }}
                className="flex-1 group relative p-6 sm:p-8 bg-white/5 border border-white/10 rounded-2xl sm:rounded-[2rem] hover:bg-white/10 hover:border-white/20 transition-all text-center sm:text-left overflow-hidden"
              >
                <div className="text-2xl sm:text-3xl font-black italic text-white mb-2 uppercase">
                  Create Private
                </div>
                <div className="text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-widest text-center sm:text-left">
                  Host a secure channel
                </div>
              </button>
            </div>

            <button
              onClick={() => setMode(null)}
              className="text-gray-500 hover:text-white uppercase font-black tracking-widest text-xs"
            >
              ← Back to Operations
            </button>
          </div>
        )}
      </div>
    );
  }

  if (phase === "SEARCHING")
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-12 text-center p-12">
        <div className="w-32 h-32 border-8 border-nexus-cyan border-t-transparent rounded-full animate-spin shadow-[0_0_50px_rgba(0,210,255,0.2)]" />
        <h2 className="text-6xl font-black italic tracking-tighter animate-pulse uppercase">
          {dbPlayers.length >= 2 ? "Match Found!" : "Searching Multiverse..."}
        </h2>
        <button
          onClick={() => setMode(null)}
          className="text-gray-500 hover:text-white uppercase font-black tracking-widest text-sm underline underline-offset-8 decoration-white/20"
        >
          Cancel Transmission
        </button>
      </div>
    );

  if (phase === "PLACEMENT") {
    return (
      <div className="flex flex-col items-center gap-8 sm:gap-12 py-8 sm:py-12 px-4 sm:px-8 max-w-[1900px] mx-auto w-full min-h-[90vh] bg-background text-foreground">
        <div className="w-full flex flex-col sm:flex-row justify-between items-center bg-card p-4 sm:p-8 rounded-2xl sm:rounded-[2.5rem] border-4 border-border shadow-xl relative overflow-hidden gap-6 sm:gap-0">
          <button
            onClick={() => setMode(null)}
            className="text-gray-500 hover:text-white font-black uppercase text-[10px] sm:text-xs tracking-[0.2em] italic z-10 order-2 sm:order-0"
          >
            ← Abort Mission
          </button>
          <div className="flex flex-col items-center z-10 order-1 sm:order-0">
            <span className="text-[8px] sm:text-[10px] font-black text-nexus-cyan uppercase tracking-[0.3em] mb-1">
              STRATEGIC ALIGNMENT
            </span>
            <h2 className="text-2xl sm:text-4xl font-black italic text-white uppercase tracking-tighter text-center">
              COMMENCE PLACEMENT
            </h2>
          </div>
          <button
            onClick={() => setIsHorizontal(!isHorizontal)}
            className="w-full sm:w-auto px-6 sm:px-10 py-3 sm:py-4 bg-nexus-cyan text-black rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] shadow-2xl hover:scale-105 active:scale-95 transition-all z-10 order-3 sm:order-0"
          >
            Align: {isHorizontal ? "H (Horizontal)" : "V (Vertical)"}
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_450px] gap-16 w-full flex-1">
          <div className="flex items-center justify-center p-12 bg-card rounded-[3.5rem] border-4 border-border shadow-xl relative overflow-hidden">
            <div className="w-full max-w-[850px] transform scale-110">
              <BattleshipBoard
                ships={myShips}
                hits={[]}
                misses={[]}
                isPlacementMode
                onShipDrop={handleShipDrop}
                draggedShip={draggedShip}
                isHorizontal={isHorizontal}
              />
            </div>
          </div>

          <div className="h-full">
            <ShipDock
              unplacedShips={unplacedShips}
              onShipDragStart={(
                e: React.DragEvent,
                type: ShipType,
                length: number,
                width: number,
              ) => {
                e.dataTransfer.setData("text/plain", type);
                setDraggedShip({ type, length, width });
              }}
              onSelect={(type, length, width) =>
                setDraggedShip({ type, length, width })
              }
              selectedShip={draggedShip}
            />
          </div>
        </div>
      </div>
    );
  }

  if (phase === "BATTLE") {
    return (
      <div className="flex flex-col items-center gap-8 sm:gap-12 py-8 sm:py-12 px-4 sm:px-8 max-w-[1900px] mx-auto w-full min-h-[95vh] bg-background text-foreground">
        <div className="w-full flex flex-col sm:flex-row justify-between items-center bg-card p-4 sm:p-8 rounded-2xl sm:rounded-[2.5rem] border-4 border-border shadow-xl relative overflow-hidden gap-6 sm:gap-4">
          <button
            onClick={() => setMode(null)}
            className="text-gray-500 hover:text-white font-black text-[10px] sm:text-xs uppercase italic tracking-widest z-10 order-2 sm:order-0"
          >
            ← ABANDON MISSION
          </button>

          <div className="flex items-center gap-4 sm:gap-12 z-10 order-1 sm:order-0">
            {/* My Info */}
            <div className="flex flex-col items-center">
              <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 italic">
                Commander (You)
              </span>
              <span className="text-base sm:text-xl font-bold text-white truncate max-w-[120px] sm:max-w-[150px]">
                {username}
              </span>
              <span className="text-2xl sm:text-3xl font-black italic text-nexus-cyan mt-1">
                {dbRoom?.state?.scores?.[userId] || 0}
              </span>
            </div>

            <div className="flex items-center gap-3 sm:gap-6">
              <div className="h-8 sm:h-12 w-px bg-white/10" />
              <div className="flex flex-col items-center">
                <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">
                  COMBAT STATUS
                </span>
                <span
                  className={`text-base sm:text-xl font-black italic uppercase tracking-widest ${isMyTurn ? "text-green-400" : "text-red-400 opacity-50 blur-[1px]"}`}
                >
                  {isMyTurn ? "Your Strike" : "Echo Location..."}
                </span>
              </div>
              <div className="h-8 sm:h-12 w-px bg-white/10" />
            </div>

            {/* Opponent Info */}
            <div className="flex flex-col items-center text-center sm:text-right">
              <span className="text-[8px] sm:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 italic opacity-50">
                Opposition
              </span>
              <span className="text-base sm:text-xl font-bold text-gray-400 truncate max-w-[120px] sm:max-w-[150px]">
                {opponent?.username ||
                  (mode === "CPU" ? "STARK BOT" : "Searching...")}
              </span>
              <span className="text-2xl sm:text-3xl font-black italic text-white/20 mt-1">
                {opponent
                  ? dbRoom?.state?.scores?.[opponent.user_id] || 0
                  : "-"}
              </span>
            </div>
          </div>

          <div className="text-white/10 font-black italic uppercase text-[8px] sm:text-xs z-10 self-end sm:self-auto">
            Room: {dbRoom?.code || "Local"}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-16 w-full flex-1">
          <motion.div
            initial={{ x: -50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="space-y-6 flex flex-col items-center"
          >
            <div className="flex items-center gap-4">
              <span className="h-0.5 w-12 bg-linear-to-r from-transparent to-red-500" />
              <h3 className="text-2xl font-black italic text-red-500/70 uppercase tracking-[0.3em]">
                Enemy Waters
              </h3>
              <span className="h-0.5 w-12 bg-linear-to-l from-transparent to-red-500" />
            </div>
            <div className="w-full max-w-[800px] p-6 bg-red-500/5 rounded-[3.5rem] border border-red-500/10 shadow-2xl relative overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.05),transparent)] pointer-events-none" />
              <BattleshipBoard
                ships={oppShips}
                hits={myHits}
                misses={myMisses}
                showShips={false}
                onCellClick={handleAttack}
                disabled={
                  !isMyTurn || (mode === "ONLINE" && dbPlayers.length < 2)
                }
              />
            </div>
          </motion.div>
          <motion.div
            initial={{ x: 50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="space-y-6 flex flex-col items-center"
          >
            <div className="flex items-center gap-4">
              <span className="h-0.5 w-12 bg-linear-to-r from-transparent to-nexus-cyan" />
              <h3 className="text-2xl font-black italic text-nexus-cyan/70 uppercase tracking-[0.3em]">
                Base Defense
              </h3>
              <span className="h-0.5 w-12 bg-linear-to-l from-transparent to-nexus-cyan" />
            </div>
            <div className="w-full max-w-[800px] p-6 bg-nexus-cyan/5 rounded-[3.5rem] border border-nexus-cyan/10 shadow-2xl relative overflow-hidden opacity-80 scale-95">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,210,255,0.05),transparent)] pointer-events-none" />
              <BattleshipBoard
                ships={myShips}
                hits={oppHits}
                misses={oppMisses}
                showShips={true}
                disabled
              />
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/95 backdrop-blur-3xl z-50 flex flex-col items-center justify-center p-12">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="text-center"
      >
        <h2 className="text-[12rem] font-black italic mb-4 uppercase tracking-tighter leading-none bg-linear-to-b from-white to-white/20 bg-clip-text text-transparent">
          MISSION
          <br />
          CONCLUDED
        </h2>
        <p className="text-4xl font-bold text-gray-500 uppercase tracking-[0.8em] mb-16 italic">
          Operation Terminated
        </p>
        <div className="flex gap-8 justify-center">
          <button
            onClick={() => setMode(null)}
            className="px-20 py-8 bg-white text-black font-black rounded-3xl hover:bg-nexus-cyan hover:text-white hover:scale-110 transition-all uppercase tracking-[0.3em] text-2xl shadow-4xl shadow-white/5 italic"
          >
            EXIT OPERATION
          </button>
        </div>
      </motion.div>
    </div>
  );
}
