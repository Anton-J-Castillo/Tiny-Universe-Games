"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

import {
  InfiltratorPlayer,
  InfiltratorRoom,
  InfiltratorTask,
  InfiltratorNotification,
} from "./types";
import { ScanResultModal } from "./scan_result_modal";

interface InfiltratorGameUIProps {
  me: InfiltratorPlayer;
  onAction: (action: string, payload?: unknown) => void;
  notification: InfiltratorNotification | null;
  onClearNotification: () => void;
  onLeaveRequest: () => void;
}

const authIcons = ["💠", "⚙️", "⚡", "🔋", "🔧", "📡"];

const ROOM_POSITIONS: Record<string, { x: number; y: number }> = {
  Bridge: { x: 3, y: 1 },
  Engine: { x: 3, y: 4 },
  Medbay: { x: 1, y: 2 },
  Cafeteria: { x: 5, y: 2 },
  Electrical: { x: 1, y: 3 },
  Storage: { x: 5, y: 3 },
  "Main Hall": { x: 3, y: 2.5 },
};

export default function InfiltratorGameUI({
  me,
  onAction,
  room,
  notification,
  onClearNotification,
  onLeaveRequest,
}: InfiltratorGameUIProps & { room: InfiltratorRoom }) {
  const [isInsideRoom, setIsInsideRoom] = useState(false);
  const [sidebarsOpen, setSidebarsOpen] = useState({
    left: true,
    right: false,
  });
  const [activeTask, setActiveTask] = useState<InfiltratorTask | null>(null);
  const [isHolding, setIsHolding] = useState(false);
  const [authSequence, setAuthSequence] = useState<string[]>([]);
  const [targetAuth, setTargetAuth] = useState<string[]>([]);
  const [showRoleCard, setShowRoleCard] = useState(false);
  const [hasSeenRole, setHasSeenRole] = useState(false);
  const [isTraveling, setIsTraveling] = useState(false);
  const [travelRoom, setTravelRoom] = useState<string | null>(null);
  const [reactionCount, setReactionCount] = useState(0);
  const [instructStep, setInstructStep] = useState(0);
  const [instructTotalSteps, setInstructTotalSteps] = useState(0);
  const [instructCurrentAction, setInstructCurrentAction] = useState<
    "CLICK" | "HOLD" | "DOUBLE_CLICK" | "WAIT"
  >("CLICK");
  const [lastClickTime, setLastClickTime] = useState(0);
  const holdTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showHowToModal, setShowHowToModal] = useState(false);
  const [noteTarget, setNoteTarget] = useState<string | null>(null);
  const [noteMessage, setNoteMessage] = useState("");
  const [showKillModal, setShowKillModal] = useState(false);
  const [scanTarget, setScanTarget] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const [showSeerSignals, setShowSeerSignals] = useState(false);
  const [scanResult, setScanResult] = useState<{
    username: string;
    role: string;
  } | null>(null);
  const hasWastedAbilityRef = React.useRef(false);
  const [chatInput, setChatInput] = useState("");
  const chatEndRef = React.useRef<HTMLDivElement>(null);
  const [hasSentGraveMessage, setHasSentGraveMessage] = useState(false);
  const [graveChatText, setGraveChatText] = useState("");

  // New Word Match Task State
  const [wordPairs, setWordPairs] = useState<
    { id: string; first: string; second: string; solved: boolean }[]
  >([]);
  const [selectedFirstHalf, setSelectedFirstHalf] = useState<string | null>(
    null,
  );
  const [shuffledSecondHalves, setShuffledSecondHalves] = useState<
    { id: string; text: string }[]
  >([]);

  // Spectate State
  const [isSpectating, setIsSpectating] = useState(false);
  const [spectateTargetId, setSpectateTargetId] = useState<string | null>(null);

  const alivePlayers = (room.players || []).filter(
    (p) => !p.isDead && p.id !== me.id,
  );

  const handleSpectateNext = () => {
    if (alivePlayers.length === 0) return;
    const currentIndex = alivePlayers.findIndex(
      (p) => p.id === spectateTargetId,
    );
    const nextIndex = (currentIndex + 1) % alivePlayers.length;
    setSpectateTargetId(alivePlayers[nextIndex].id);
  };

  const handleSpectatePrev = () => {
    if (alivePlayers.length === 0) return;
    const currentIndex = alivePlayers.findIndex(
      (p) => p.id === spectateTargetId,
    );
    const prevIndex =
      (currentIndex - 1 + alivePlayers.length) % alivePlayers.length;
    setSpectateTargetId(alivePlayers[prevIndex].id);
  };

  // Auto-scroll chat
  React.useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [room.messages]);

  // Monitor Scan Target Presence
  React.useEffect(() => {
    if (scanTarget) {
      const targetStillHere = room.players.find(
        (p) => p.id === scanTarget && p.currentRoom === me.currentRoom,
      );
      if (!targetStillHere && !hasWastedAbilityRef.current) {
        // Target lost! Failed scan.
        hasWastedAbilityRef.current = true;
        setScanTarget(null);
        setScanProgress(0);
        setIsScanning(false);
        // Use setTimeout to avoid setState during render
        setTimeout(() => {
          onAction("WASTE_ABILITY");
        }, 0);
      }
    } else {
      // Reset the ref when scan target is cleared
      hasWastedAbilityRef.current = false;
    }
  }, [scanTarget, room.players, me.currentRoom, onAction]);

  // Monitor for scan result notifications
  React.useEffect(() => {
    if (
      notification &&
      notification.type === "SYSTEM" &&
      notification.message.includes("SCAN COMPLETE:")
    ) {
      console.log("Scan notification received:", notification.message);
      // Parse the message: "SCAN COMPLETE: Username is ROLE"
      const match = notification.message.match(/SCAN COMPLETE: (.+) is (.+)/);
      if (match) {
        console.log("Parsed scan result:", {
          username: match[1],
          role: match[2],
        });
        setScanResult({ username: match[1], role: match[2] });
      } else {
        console.log("Failed to parse scan message");
      }
    }
  }, [notification]);

  // Handle Scan Progress
  React.useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isScanning && scanTarget) {
      interval = setInterval(() => {
        setScanProgress((prev) => {
          const next = prev + 100 / 60; // 60 ticks (~6 seconds if 100ms interval)
          return next;
        });
      }, 100);
    } else {
      setScanProgress(0);
    }
    return () => clearInterval(interval);
  }, [isScanning, scanTarget]);

  // Handle Scan Completion
  React.useEffect(() => {
    if (scanProgress >= 100 && scanTarget) {
      console.log(
        "SCAN COMPLETED in UI, calling onAction for target:",
        scanTarget,
      );
      onAction("USE_ABILITY", scanTarget);
      setScanTarget(null);
      setScanProgress(0);
      setIsScanning(false);
    }
  }, [scanProgress, scanTarget, onAction]);

  // Sync Spectate Room View
  React.useEffect(() => {
    if (isSpectating && spectateTargetId) {
      const target = room.players.find((p) => p.id === spectateTargetId);
      if (target && target.currentRoom !== me.currentRoom) {
        // Move spectator to target's room
        onAction("MOVE", target.currentRoom);
      }
    }
  }, [isSpectating, spectateTargetId, room.players, me.currentRoom, onAction]);

  // Force into room during Lights Out
  React.useEffect(() => {
    if (room.subPhase === "LIGHTS_OUT" && !isInsideRoom) {
      setIsInsideRoom(true);
    }
  }, [room.subPhase, isInsideRoom]);

  React.useEffect(() => {
    if (room.status === "PLAYING" && !hasSeenRole) {
      setShowRoleCard(true);
      setHasSeenRole(true);
    }
  }, [room.status, hasSeenRole]);

  // Sync Ready Prompt (Close for everyone when all ready)
  React.useEffect(() => {
    if (
      room.readyPlayers?.length === room.players?.length &&
      room.players?.length > 0 &&
      showRoleCard
    ) {
      setShowRoleCard(false);
    }
  }, [room.readyPlayers, room.players, showRoleCard]);

  // Reset UI modals on phase change
  React.useEffect(() => {
    if (room.subPhase !== "LIGHTS_OUT") {
      setShowKillModal(false);
    }
    if (room.subPhase !== "TASKS") {
      setShowSeerSignals(false);
    }
  }, [room.subPhase]);

  React.useEffect(() => {
    if (activeTask?.type === "auth") {
      const target = Array.from(
        { length: 8 },
        () => authIcons[Math.floor(Math.random() * authIcons.length)],
      );
      setTargetAuth(target);
      setAuthSequence([]);
    } else if (activeTask?.type === "reaction") {
      setReactionCount(0);
    } else if (activeTask?.type === "instructed") {
      setInstructStep(0);
      setInstructTotalSteps(6); //~15 seconds total
      setInstructCurrentAction("CLICK");
    } else if (activeTask?.type === "word_match") {
      const pool = [
        ["Infil", "trator"],
        ["Space", "ship"],
        ["Plasma", "Core"],
        ["Warp", "Drive"],
        ["Life", "Support"],
        ["Star", "Chart"],
        ["Galaxy", "Map"],
        ["Cryo", "Pod"],
        ["Oxygen", "Tank"],
        ["Engine", "Block"],
      ];
      const selected = [...pool].sort(() => 0.5 - Math.random()).slice(0, 5);
      const pairs = selected.map(([first, second], idx) => ({
        id: `pair-${idx}`,
        first,
        second,
        solved: false,
      }));
      setWordPairs(pairs);
      setShuffledSecondHalves(
        [...pairs]
          .map((p) => ({ id: p.id, text: p.second }))
          .sort(() => 0.5 - Math.random()),
      );
      setSelectedFirstHalf(null);
    } else {
      setIsHolding(false);
    }
  }, [activeTask]);

  const handleInstructAction = (type: "CLICK" | "HOLD" | "DOUBLE_CLICK") => {
    if (!activeTask || activeTask.type !== "instructed") return;
    if (type === instructCurrentAction) {
      const nextStep = instructStep + 1;
      if (nextStep >= instructTotalSteps) {
        onAction("COMPLETE_TASK", activeTask.id);
        setActiveTask(null);
      } else {
        setInstructStep(nextStep);
        const actions: ("CLICK" | "HOLD" | "DOUBLE_CLICK" | "WAIT")[] = [
          "CLICK",
          "HOLD",
          "DOUBLE_CLICK",
          "WAIT",
        ];
        setInstructCurrentAction(
          actions[Math.floor(Math.random() * actions.length)],
        );
      }
    }
  };

  // Special handling for WAIT state in instructed task
  React.useEffect(() => {
    if (activeTask?.type === "instructed" && instructCurrentAction === "WAIT") {
      const timer = setTimeout(() => {
        const nextStep = instructStep + 1;
        if (nextStep >= instructTotalSteps) {
          onAction("COMPLETE_TASK", activeTask.id);
          setActiveTask(null);
        } else {
          setInstructStep(nextStep);
          setInstructCurrentAction("CLICK");
        }
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [
    instructCurrentAction,
    activeTask,
    instructStep,
    instructTotalSteps,
    onAction,
  ]);

  const handleTravel = (roomName: string) => {
    if (isTraveling || me.currentRoom === roomName) return;

    const start = ROOM_POSITIONS[me.currentRoom];
    const end = ROOM_POSITIONS[roomName];
    const dist = Math.sqrt(
      Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2),
    );
    const travelTime = Math.max(2000, dist * 1500); // 2-8 seconds depending on distance

    setIsTraveling(true);
    setTravelRoom(roomName);

    setTimeout(() => {
      onAction("MOVE", roomName);
      setIsInsideRoom(true);
      setIsTraveling(false);
      setTravelRoom(null);
    }, travelTime);
  };

  const handleMapRoomClick = (roomName: string) => {
    if (roomName === me.currentRoom) {
      setIsInsideRoom(true);
    } else {
      // Restriction: Only Infiltrators and Assassins can move during Lights Out
      const isEvil = me.role === "INFILTRATOR" || me.role === "ASSASSIN";
      if (
        room.status === "PLAYING" &&
        room.subPhase === "LIGHTS_OUT" &&
        !isEvil
      ) {
        console.log(
          "Movement blocked: Good team cannot move during Lights Out",
        );
        return;
      }
      handleTravel(roomName);
    }
  };

  // Filter players in the same room (EXCLUDING self)
  const localPlayers = room.players.filter(
    (p: InfiltratorPlayer) =>
      p.currentRoom === me.currentRoom && p.id !== me.id,
  );

  // Tasks for this specific room
  const roomTasks = me.tasks.filter((t) => t.room === me.currentRoom);
  return (
    <div className="fixed inset-0 z-100 flex bg-black selection:bg-nexus-blue/30 overflow-y-auto custom-scrollbar md:overflow-hidden">
      {/* SIDEBAR TOGGLES - REPOSITIONED (HIDDEN IF DEAD/SPECTATING) */}
      {!me.isDead && !isSpectating && (
        <>
          <div className="fixed left-0 top-1/2 -translate-y-1/2 z-60 pointer-events-none">
            <button
              onClick={() =>
                setSidebarsOpen((prev) => ({ ...prev, left: !prev.left }))
              }
              className={`p-4 bg-nexus-dark/80 border-y border-r border-white/10 rounded-r-2xl hover:bg-nexus-blue/20 transition-all pointer-events-auto shadow-2xl group flex items-center justify-center ${
                sidebarsOpen.left ? "translate-x-64" : "translate-x-0"
              }`}
              title={sidebarsOpen.left ? "Close Tasks" : "Open Tasks"}
            >
              <span className="text-xl group-hover:scale-125 transition-transform">
                {sidebarsOpen.left ? "←" : "📂"}
              </span>
            </button>
          </div>

          <div className="fixed right-0 top-1/2 -translate-y-1/2 z-60 pointer-events-none">
            <button
              onClick={() =>
                setSidebarsOpen((prev) => ({ ...prev, right: !prev.right }))
              }
              className={`p-4 bg-nexus-dark/80 border-y border-l border-white/10 rounded-l-2xl hover:bg-nexus-blue/20 transition-all pointer-events-auto shadow-2xl group flex items-center justify-center ${
                sidebarsOpen.right ? "-translate-x-80" : "translate-x-0"
              }`}
              title={sidebarsOpen.right ? "Close Members" : "Open Members"}
            >
              <span className="text-xl group-hover:scale-125 transition-transform">
                {sidebarsOpen.right ? "→" : "👥"}
              </span>
            </button>
          </div>
        </>
      )}

      {/* PHASE TIMER & STATUS */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 z-60">
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-6 px-8 py-3 bg-black/60 backdrop-blur-2xl border border-white/10 rounded-[2rem] shadow-[0_0_50px_rgba(0,0,0,0.5)]">
            <div className="flex flex-col items-end">
              <span
                className={`text-[10px] font-black uppercase tracking-[0.3em] ${
                  room.subPhase === "LIGHTS_OUT"
                    ? "text-red-500"
                    : "text-nexus-blue"
                }`}
              >
                {room.subPhase === "LIGHTS_OUT" ? "Lights Out" : "System Tasks"}
              </span>
              <span className="text-gray-500 text-[8px] font-bold uppercase tracking-widest leading-none">
                Status Active
              </span>
            </div>

            <div className="w-px h-8 bg-white/10" />

            <div
              className={`text-3xl font-black italic tabular-nums ${
                room.phaseTimer <= 10
                  ? "text-red-500 animate-pulse"
                  : "text-white"
              }`}
            >
              {Math.floor(room.phaseTimer / 60)}:
              {(room.phaseTimer % 60).toString().padStart(2, "0")}
            </div>
          </div>

          {/* Phase Progress Bar */}
          <div className="w-32 h-1 bg-white/5 rounded-full overflow-hidden border border-white/5">
            <motion.div
              className={`h-full ${
                room.subPhase === "LIGHTS_OUT" ? "bg-red-500" : "bg-nexus-blue"
              }`}
              initial={{ width: "100%" }}
              animate={{
                width: `${
                  (room.phaseTimer /
                    (room.subPhase === "LIGHTS_OUT" ? 60 : 120)) *
                  100
                }%`,
              }}
              transition={{ ease: "linear" }}
            />
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {!isInsideRoom ? (
          <motion.div
            key="map-view"
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-0 flex flex-col items-center justify-center"
          >
            {/* MAIN MAP AREA */}
            <div className="w-full max-w-5xl aspect-video bg-[#0a0a0a] rounded-3xl border border-white/5 relative overflow-hidden shadow-2xl flex items-center justify-center p-8">
              <div className="absolute inset-0 grid grid-cols-6 grid-rows-4 gap-4 p-8">
                {[
                  { name: "Bridge", r: "row-start-1 col-start-3 col-span-2" },
                  { name: "Engine", r: "row-start-4 col-start-3 col-span-2" },
                  { name: "Medbay", r: "row-start-2 col-start-1 col-span-2" },
                  {
                    name: "Cafeteria",
                    r: "row-start-2 col-start-5 col-span-2",
                  },
                  {
                    name: "Electrical",
                    r: "row-start-3 col-start-1 col-span-2",
                  },
                  { name: "Storage", r: "row-start-3 col-start-5 col-span-2" },
                  {
                    name: "Main Hall",
                    r: "row-start-2 row-span-2 col-start-3 col-span-2",
                  },
                ].map((roomNode) => {
                  const playerCount = room.players.filter(
                    (p) => p.currentRoom === roomNode.name && !p.isDead,
                  ).length;

                  return (
                    <button
                      key={roomNode.name}
                      onClick={() => handleMapRoomClick(roomNode.name)}
                      className={`relative ${
                        roomNode.r
                      } bg-white/5 rounded-3xl border transition-all flex flex-col items-center justify-center group ${
                        me.currentRoom === roomNode.name
                          ? "border-nexus-blue bg-nexus-blue/10 shadow-[0_0_30px_rgba(59,130,246,0.2)]"
                          : "border-white/10 hover:bg-white/10 hover:border-white/30"
                      }`}
                    >
                      <span
                        className={`text-xs font-black uppercase tracking-[0.2em] transition-colors ${
                          me.currentRoom === roomNode.name
                            ? "text-nexus-blue"
                            : "text-white/30 group-hover:text-white"
                        }`}
                      >
                        {roomNode.name}
                      </span>
                      {playerCount > 0 && (
                        <div className="absolute top-2 right-2 flex items-center gap-1 bg-white/10 px-1.5 py-0.5 rounded text-[8px] font-bold text-gray-400">
                          <span>👤</span>
                          <span>{playerCount}</span>
                        </div>
                      )}
                      {me.currentRoom === roomNode.name && (
                        <div className="mt-2 text-[8px] font-bold text-nexus-blue animate-pulse uppercase tracking-widest bg-nexus-blue/20 px-2 py-0.5 rounded-full">
                          YOU ARE HERE
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="room-view"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute inset-0 flex"
          >
            {/* ROOM BACKGROUND SHADER / GRADIENTS */}
            <div className="absolute inset-0 bg-linear-to-b from-white/5 to-transparent pointer-events-none" />

            {/* EXIT BUTTON */}
            <div className="absolute top-8 left-8 z-50">
              {room.subPhase !== "LIGHTS_OUT" &&
                !me.isDead &&
                !isSpectating && (
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => setIsInsideRoom(false)}
                      className="group flex items-center gap-4 bg-black/40 hover:bg-white/10 border border-white/10 backdrop-blur-xl px-6 py-3 rounded-2xl transition-all hover:scale-105 active:scale-95"
                    >
                      <span className="text-xl group-hover:-translate-x-1 transition-transform">
                        ←
                      </span>
                      <span className="text-[10px] font-black uppercase tracking-widest">
                        Exit to Map
                      </span>
                    </button>
                    {localPlayers.length > 0 && (
                      <button
                        onClick={() => {
                          setNoteTarget(localPlayers[0].id);
                          setShowNoteModal(true);
                        }}
                        className="group flex items-center gap-4 bg-nexus-blue/20 hover:bg-nexus-blue border border-nexus-blue/30 backdrop-blur-xl px-6 py-3 rounded-2xl transition-all hover:scale-105 active:scale-95 text-nexus-blue hover:text-black"
                      >
                        <span className="text-xl">📩</span>
                        <span className="text-[10px] font-black uppercase tracking-widest">
                          Pass Note
                        </span>
                      </button>
                    )}
                  </div>
                )}
            </div>

            {/* CENTER CONTENT - TASKS */}
            <div className="flex-1 flex flex-col items-center justify-center p-6 relative">
              <div className="mb-6 text-center pointer-events-none">
                <h1 className="text-4xl font-black text-white italic uppercase tracking-tighter mb-2">
                  {me.currentRoom}
                </h1>
                <div className="h-1 w-24 bg-nexus-blue mx-auto rounded-full" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl w-full">
                {roomTasks.length > 0 ? (
                  roomTasks.map((task) => (
                    <button
                      key={task.id}
                      onClick={() =>
                        !task.completed &&
                        !me.isDead &&
                        !isSpectating &&
                        setActiveTask(task)
                      }
                      disabled={task.completed || me.isDead || isSpectating}
                      className={`relative aspect-3/2 flex flex-col items-center justify-center gap-6 rounded-[2.5rem] border-2 transition-all p-8 group ${
                        task.completed
                          ? "bg-green-500/10 border-green-500/20 opacity-50 cursor-default"
                          : me.isDead || isSpectating
                            ? "bg-white/5 border-white/5 opacity-50 cursor-default"
                            : "bg-white/5 border-white/10 hover:border-nexus-blue hover:bg-white/10 active:scale-95"
                      }`}
                    >
                      <div
                        className={`text-4xl transition-transform group-hover:scale-110 ${
                          task.completed ? "grayscale opacity-50" : ""
                        }`}
                      >
                        {task.completed ? "✔️" : "⚙️"}
                      </div>
                      <div className="text-center">
                        <div
                          className={`text-lg font-black uppercase tracking-tight mb-1 ${
                            task.completed
                              ? "text-green-500 line-through"
                              : "text-white"
                          }`}
                        >
                          {task.name}
                        </div>
                        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                          {task.completed ? "COMPLETED" : "READY TO INTERACT"}
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="col-span-full py-20 bg-white/5 border border-white/5 rounded-[3rem] text-center backdrop-blur-sm">
                    <div className="text-4xl mb-6 opacity-30">🛡️</div>
                    <p className="text-gray-500 font-bold uppercase tracking-widest text-xs">
                      No active systems require calibration in this sector.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LEAVE BUTTON - TOP RIGHT (CONDITIONAL) */}
      {!activeTask &&
        !scanTarget &&
        !scanResult &&
        !showKillModal &&
        !showNoteModal &&
        !sidebarsOpen.right &&
        !me.isDead &&
        !isSpectating && (
          <div className="absolute top-4 right-4 z-100 flex gap-4 pointer-events-auto">
            <button
              onClick={() => setShowHowToModal(true)}
              className="px-4 py-2 bg-nexus-blue/10 hover:bg-nexus-blue/30 text-nexus-blue border border-nexus-blue/30 rounded-xl transition-all font-black uppercase text-[10px] tracking-widest backdrop-blur-xl shadow-2xl relative pointer-events-auto"
            >
              Mission Guide
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onLeaveRequest();
              }}
              className="px-4 py-2 bg-red-500/30 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/40 rounded-xl transition-all font-black uppercase text-[10px] tracking-widest backdrop-blur-xl shadow-2xl relative pointer-events-auto"
            >
              Leave Game
            </button>
          </div>
        )}

      {/* LEFT SIDEBAR - ROLES & TASKS (COLLAPSIBLE) */}
      <AnimatePresence>
        {sidebarsOpen.left && (
          <motion.div
            initial={{ x: -256 }}
            animate={{ x: 0 }}
            exit={{ x: -256 }}
            className="w-64 border-r border-white/10 p-4 flex flex-col gap-6 z-20 absolute left-0 top-0 h-full backdrop-blur-xl bg-nexus-dark/80"
          >
            <button
              onClick={() =>
                setSidebarsOpen((prev) => ({ ...prev, left: false }))
              }
              className="absolute top-4 right-4 p-2 hover:bg-white/5 rounded-lg text-xs z-50 text-gray-500 hover:text-white transition-colors"
            >
              ←
            </button>
            {/* ROLE CARD */}
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 mt-12">
              <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                Current Identity
              </h2>
              <div
                className={`text-xl font-black italic uppercase ${
                  me.role === "INFILTRATOR" ? "text-red-500" : "text-nexus-blue"
                }`}
              >
                {me.role || "CREW MEMBER"}
              </div>
              <p className="text-[10px] text-gray-500 mt-2 leading-relaxed">
                {me.role === "INFILTRATOR"
                  ? "Eliminate the crew. Don't get caught."
                  : "Complete tasks. Survive. Find the impostor."}
              </p>
            </div>

            {/* GLOBAL TASK PROGRESS */}
            {me.role !== "INFILTRATOR" && me.role !== "ASSASSIN" && (
              <div className="px-4 py-3 rounded-xl bg-white/5 border border-white/10">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    Total Progress
                  </span>
                  <span className="text-[10px] font-black text-green-500">
                    {room.players.reduce((acc, p) => {
                      if (["INFILTRATOR", "ASSASSIN"].includes(p.role))
                        return acc;
                      return acc + p.tasks.filter((t) => t.completed).length;
                    }, 0)}
                    /{room.tasksNeeded || 1}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden border border-white/5">
                  <motion.div
                    className="h-full bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]"
                    initial={{ width: 0 }}
                    animate={{
                      width: `${Math.min(
                        100,
                        (room.players.reduce((acc, p) => {
                          if (["INFILTRATOR", "ASSASSIN"].includes(p.role))
                            return acc;
                          return (
                            acc + p.tasks.filter((t) => t.completed).length
                          );
                        }, 0) /
                          (room.tasksNeeded || 1)) *
                          100,
                      )}%`,
                    }}
                    transition={{ duration: 1 }}
                  />
                </div>
                {room.players.reduce((acc, p) => {
                  if (["INFILTRATOR", "ASSASSIN"].includes(p.role)) return acc;
                  return acc + p.tasks.filter((t) => t.completed).length;
                }, 0) >= (room.tasksNeeded || 1) && (
                  <div className="mt-4 space-y-2">
                    <div className="text-center text-[8px] font-bold text-green-500 uppercase tracking-widest animate-pulse">
                      Ready to Call Meeting
                    </div>
                    {!me.isDead && !isSpectating && (
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onAction("CALL_MEETING")}
                        className={`w-full py-3 rounded-xl border font-black uppercase text-[10px] tracking-[0.2em] transition-all shadow-xl flex items-center justify-center gap-2 ${
                          room.subPhase === "TASKS"
                            ? "bg-orange-500/10 border-orange-500/40 text-orange-500 hover:bg-orange-500 hover:text-white cursor-pointer"
                            : "bg-gray-500/10 border-gray-500/20 text-gray-500 cursor-not-allowed opacity-50"
                        }`}
                      >
                        <span>🚨</span>
                        <span>Call Meeting</span>
                      </motion.button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TASK LIST BRIEF */}
            <div className="flex-1 overflow-y-auto">
              <h3 className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-4 flex items-center justify-between">
                <span>Mission Manifest</span>
                <span className="bg-white/10 px-1.5 py-0.5 rounded text-[8px]">
                  {me.tasks.filter((t) => t.completed).length}/{me.tasks.length}
                </span>
              </h3>
              <div className="space-y-2">
                {me.tasks.map((task) => (
                  <div
                    key={task.id}
                    className={`p-3 rounded-lg border transition-all ${
                      task.completed
                        ? "bg-green-500/5 border-green-500/20"
                        : "bg-white/5 border-white/5"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${
                          task.completed
                            ? "bg-green-500 shadow-[0_0_5px_green]"
                            : "bg-gray-600"
                        }`}
                      />
                      <div
                        className={`text-[10px] font-bold truncate ${
                          task.completed ? "text-green-500/70" : "text-white/70"
                        }`}
                      >
                        {task.name}
                      </div>
                    </div>
                    <div className="text-[8px] uppercase tracking-widest text-gray-500 pl-3">
                      {task.room}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MINIGAME MODAL */}
      <AnimatePresence>
        {activeTask && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-100 flex items-center justify-center bg-black/90 backdrop-blur-md p-8"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-2xl bg-nexus-dark border border-white/10 rounded-[3rem] overflow-hidden shadow-[0_0_100px_rgba(59,130,246,0.1)] flex flex-col"
            >
              {/* MODAL HEADER */}
              <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/2">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-2xl bg-nexus-blue/20 flex items-center justify-center text-xl">
                    ⚙️
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white italic uppercase">
                      {activeTask.name}
                    </h2>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                      {activeTask.room} • System Calibration
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveTask(null)}
                  className="w-12 h-12 rounded-2xl bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* MODAL CONTENT - DYNAMIC MINIGAME */}
              <div className="flex-1 p-12 flex flex-col items-center justify-center min-h-[400px]">
                {activeTask.type === "progress" && (
                  <div className="w-full max-w-md space-y-12 text-center flex flex-col items-center">
                    <p className="text-gray-400 font-medium italic">
                      Maintain physical contact with the sync interface...
                    </p>
                    <div className="w-full relative h-6 bg-white/5 rounded-full overflow-hidden border border-white/5 p-1">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: isHolding ? "100%" : "0%" }}
                        transition={{
                          duration: isHolding ? 10 : 0.5,
                          ease: "linear",
                        }}
                        onUpdate={(latest) => {
                          if (
                            typeof latest.width === "string" &&
                            latest.width === "100%"
                          ) {
                            onAction("COMPLETE_TASK", activeTask.id);
                            setActiveTask(null);
                          }
                        }}
                        className="h-full bg-nexus-blue rounded-full shadow-[0_0_20px_rgba(59,130,246,0.5)]"
                      />
                    </div>
                    <button
                      onPointerDown={() => setIsHolding(true)}
                      onPointerUp={() => setIsHolding(false)}
                      onPointerLeave={() => setIsHolding(false)}
                      className="w-32 h-32 rounded-full bg-nexus-blue/10 border-4 border-nexus-blue/30 flex flex-col items-center justify-center text-[10px] font-black uppercase tracking-widest text-nexus-blue hover:bg-nexus-blue/20 hover:border-nexus-blue transition-all active:scale-90 shadow-[0_0_30px_rgba(59,130,246,0.1)] group select-none touch-none"
                    >
                      <span className="text-2xl mb-2 group-active:scale-110 transition-transform">
                        ⚡
                      </span>
                      HOLD
                    </button>
                    <div className="w-full flex justify-between text-[8px] font-black text-white/20 uppercase tracking-[0.2em]">
                      <span>{isHolding ? "Syncing..." : "Ready"}</span>
                      <span>
                        {isHolding ? "Pulse Active" : "100% Complete"}
                      </span>
                    </div>
                  </div>
                )}

                {activeTask.type === "auth" && (
                  <div className="w-full max-w-lg space-y-12 text-center flex flex-col items-center">
                    <p className="text-gray-400 font-medium italic">
                      Enter the required security sequence...
                    </p>

                    {/* TARGET CARD */}
                    <div className="flex gap-4 p-6 bg-white/5 border border-white/10 rounded-3xl shadow-inner">
                      {targetAuth.map((icon, i) => (
                        <div
                          key={i}
                          className="w-14 h-14 bg-nexus-dark rounded-xl flex items-center justify-center text-2xl border border-white/5 shadow-lg"
                        >
                          {icon}
                        </div>
                      ))}
                    </div>

                    {/* CURRENT PROGRESS */}
                    <div className="flex gap-2 w-full max-w-sm justify-center">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-2 flex-1 rounded-full transition-all duration-300 ${
                            i < authSequence.length
                              ? "bg-nexus-blue shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                              : "bg-white/5"
                          }`}
                        />
                      ))}
                    </div>

                    {/* INTERACTIVE ICONS */}
                    <div className="grid grid-cols-3 gap-6">
                      {authIcons.map((icon, i) => (
                        <motion.button
                          key={i}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => {
                            const currentTarget =
                              targetAuth[authSequence.length];
                            if (icon === currentTarget) {
                              const nextSequence = [...authSequence, icon];
                              if (nextSequence.length >= 8) {
                                onAction("COMPLETE_TASK", activeTask.id);
                                setActiveTask(null);
                              } else {
                                setAuthSequence(nextSequence);
                              }
                            } else {
                              setAuthSequence([]);
                            }
                          }}
                          className="w-20 h-20 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center text-3xl hover:bg-white/10 transition-colors shadow-xl"
                        >
                          {icon}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                )}

                {activeTask.type === "scrub" && (
                  <div className="w-full max-w-md space-y-8 text-center flex flex-col items-center">
                    <p className="text-gray-400 font-medium italic">
                      Polish away the oxidation layer...
                    </p>
                    <div className="relative w-72 h-72 rounded-[3rem] bg-gray-950 border border-white/10 flex items-center justify-center overflow-hidden shadow-2xl group cursor-crosshair">
                      {/* SHINY LOGO (UNDERNEATH) */}
                      <div className="text-9xl filter drop-shadow-[0_0_30px_rgba(59,130,246,0.5)] selection:bg-transparent">
                        💠
                      </div>

                      {/* DIRT LAYER */}
                      <motion.div
                        className="absolute inset-0 bg-[#1a1a1a] z-20 flex items-center justify-center mix-blend-multiply"
                        onMouseMove={(e) => {
                          const target = e.currentTarget;
                          const currentOpacity = parseFloat(
                            target.style.opacity || "1",
                          );
                          if (currentOpacity > 0.05) {
                            target.style.opacity = (
                              currentOpacity - 0.002
                            ).toString();
                          } else {
                            onAction("COMPLETE_TASK", activeTask.id);
                            setActiveTask(null);
                          }
                        }}
                        style={{ opacity: 1 }}
                      >
                        <div className="text-[10px] font-black text-white/10 uppercase tracking-[0.5em] select-none">
                          Target Insignia
                        </div>
                      </motion.div>

                      {/* GLASS EFFECT */}
                      <div className="absolute inset-0 bg-linear-to-br from-white/5 to-transparent pointer-events-none z-30" />
                    </div>
                    <div className="text-[10px] font-black text-nexus-blue uppercase tracking-widest animate-pulse mt-4">
                      Move mouse over target to polish
                    </div>
                  </div>
                )}

                {activeTask.type === "wires" && (
                  <div className="w-full max-w-sm space-y-6">
                    <p className="text-center text-gray-400 text-sm mb-8">
                      Connect the matching colored circuits...
                    </p>
                    {["red", "blue", "yellow", "green", "purple", "orange"].map(
                      (color) => (
                        <div
                          key={color}
                          className="flex items-center justify-between gap-12 h-10"
                        >
                          <div
                            className={`w-6 h-6 rounded-lg shadow-lg`}
                            style={{ backgroundColor: color }}
                          />
                          <motion.div className="flex-1 border-t-2 border-dashed border-white/20 relative">
                            <motion.button
                              whileHover={{ scale: 1.2 }}
                              onClick={(e) => {
                                const btn = e.currentTarget;
                                if (btn.style.backgroundColor === color) return;
                                btn.style.backgroundColor = color;
                                btn.classList.add(
                                  "shadow-[0_0_15px_" + color + "]",
                                );

                                // Check if all are connected
                                const allDots = Array.from(
                                  btn.parentElement?.parentElement?.parentElement?.querySelectorAll(
                                    "button",
                                  ) || [],
                                );
                                const allConnected = allDots.every(
                                  (b) => b.style.backgroundColor !== "",
                                );

                                if (allConnected && allDots.length === 6) {
                                  setTimeout(() => {
                                    onAction("COMPLETE_TASK", activeTask.id);
                                    setActiveTask(null);
                                  }, 1200);
                                }
                              }}
                              className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 bg-gray-700 rounded-full cursor-pointer hover:bg-gray-500 transition-all"
                            />
                          </motion.div>
                          <div
                            className={`w-6 h-6 rounded-lg shadow-lg`}
                            style={{ backgroundColor: color }}
                          />
                        </div>
                      ),
                    )}
                  </div>
                )}

                {activeTask.type === "reaction" && (
                  <div className="relative w-full h-[400px] border border-white/5 rounded-3xl bg-black/40 overflow-hidden">
                    <p className="absolute inset-0 flex items-center justify-center text-white/5 text-4xl font-black uppercase pointer-events-none">
                      Reflex Test
                    </p>
                    <motion.button
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{
                        opacity: 1,
                        scale: 1,
                        x: [0, 150, -150, 200],
                        y: [0, -100, 100, -50],
                      }}
                      transition={{
                        duration: 8,
                        repeat: Infinity,
                        repeatType: "reverse",
                        ease: "linear",
                      }}
                      whileTap={{ scale: 0.8 }}
                      onClick={() => {
                        const next = reactionCount + 1;
                        if (next >= 5) {
                          onAction("COMPLETE_TASK", activeTask.id);
                          setActiveTask(null);
                        } else {
                          setReactionCount(next);
                        }
                      }}
                      className="absolute left-1/2 top-1/2 -ml-10 -mt-10 w-20 h-20 bg-nexus-blue rounded-full border-4 border-white shadow-[0_0_30px_rgba(59,130,246,0.5)] flex flex-col items-center justify-center font-black text-white z-10"
                    >
                      <span className="text-xs">TAP!</span>
                      <span className="text-[10px] opacity-50">
                        {reactionCount}/5
                      </span>
                    </motion.button>
                  </div>
                )}

                {activeTask.type === "instructed" && (
                  <div className="w-full max-w-md space-y-10 text-center flex flex-col items-center">
                    <div className="space-y-2">
                      <p className="text-gray-500 text-[10px] font-black uppercase tracking-[0.3em]">
                        Module status
                      </p>
                      <h3 className="text-2xl font-black text-white italic uppercase tracking-tighter">
                        System Diagnostic
                      </h3>
                    </div>

                    <div className="relative w-full h-32 bg-white/5 border border-white/10 rounded-3xl flex flex-col items-center justify-center overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${
                            (instructStep / instructTotalSteps) * 100
                          }%`,
                        }}
                        className="absolute bottom-0 left-0 h-1 bg-nexus-blue shadow-[0_0_15px_rgba(59,130,246,0.5)]"
                      />
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={instructCurrentAction}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="text-center"
                        >
                          <span className="text-[10px] font-bold text-nexus-blue uppercase tracking-widest block mb-1">
                            Instruction
                          </span>
                          <span className="text-3xl font-black text-white italic uppercase">
                            {instructCurrentAction === "WAIT"
                              ? "WAITING..."
                              : instructCurrentAction.replace("_", " ")}
                          </span>
                        </motion.div>
                      </AnimatePresence>
                    </div>

                    <button
                      onClick={() => {
                        const now = Date.now();
                        if (instructCurrentAction === "DOUBLE_CLICK") {
                          if (now - lastClickTime < 300) {
                            handleInstructAction("DOUBLE_CLICK");
                          }
                          setLastClickTime(now);
                        } else {
                          handleInstructAction("CLICK");
                        }
                      }}
                      onPointerDown={() => {
                        if (instructCurrentAction === "HOLD") {
                          holdTimerRef.current = setTimeout(
                            () => handleInstructAction("HOLD"),
                            2000,
                          );
                        }
                      }}
                      onPointerUp={() => {
                        if (holdTimerRef.current) {
                          clearTimeout(holdTimerRef.current);
                          holdTimerRef.current = null;
                        }
                      }}
                      className="w-40 h-40 rounded-full bg-white/5 border-4 border-white/10 flex items-center justify-center text-xs font-black uppercase tracking-widest text-white hover:bg-white/10 hover:border-nexus-blue transition-all active:scale-95 shadow-2xl group select-none"
                    >
                      <div className="flex flex-col items-center gap-2">
                        <span className="text-4xl group-active:scale-110 transition-transform">
                          🕹️
                        </span>
                        <span>Interact</span>
                      </div>
                    </button>

                    <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                      Step {instructStep + 1} of {instructTotalSteps}
                    </div>
                  </div>
                )}
                {activeTask.type === "word_match" && (
                  <div className="w-full max-w-lg space-y-10 text-center flex flex-col items-center">
                    <p className="text-gray-400 font-medium italic">
                      Match the database fragments to restore data integrity...
                    </p>

                    <div className="grid grid-cols-2 gap-12 w-full">
                      {/* FIRST HALVES */}
                      <div className="space-y-4">
                        <p className="text-[10px] font-black text-nexus-blue uppercase tracking-widest text-left mb-6">
                          Prefix Fragments
                        </p>
                        {wordPairs.map((pair) => (
                          <button
                            key={pair.id}
                            onClick={() =>
                              !pair.solved && setSelectedFirstHalf(pair.id)
                            }
                            disabled={pair.solved}
                            className={`w-full p-4 rounded-xl border transition-all text-left font-bold uppercase tracking-widest ${
                              pair.solved
                                ? "bg-green-500/10 border-green-500/20 text-green-500/50"
                                : selectedFirstHalf === pair.id
                                  ? "bg-nexus-blue border-nexus-blue text-white shadow-[0_0_20px_rgba(59,130,246,0.5)]"
                                  : "bg-white/5 border-white/10 text-white hover:bg-white/10"
                            }`}
                          >
                            {pair.first}_
                            {pair.solved && (
                              <span className="float-right text-xs">✓</span>
                            )}
                          </button>
                        ))}
                      </div>

                      {/* SECOND HALVES */}
                      <div className="space-y-4 pt-0">
                        <p className="text-[10px] font-black text-nexus-blue uppercase tracking-widest text-right mb-6">
                          Suffix Fragments
                        </p>
                        {shuffledSecondHalves.map((half) => {
                          const pair = wordPairs.find((p) => p.id === half.id);
                          const isSolved = pair?.solved;

                          return (
                            <button
                              key={half.id}
                              onClick={() => {
                                if (selectedFirstHalf === half.id) {
                                  // Correct Match!
                                  const nextPairs = wordPairs.map((p) =>
                                    p.id === half.id
                                      ? { ...p, solved: true }
                                      : p,
                                  );
                                  setWordPairs(nextPairs);
                                  setSelectedFirstHalf(null);

                                  if (nextPairs.every((p) => p.solved)) {
                                    setTimeout(() => {
                                      onAction("COMPLETE_TASK", activeTask.id);
                                      setActiveTask(null);
                                    }, 1000);
                                  }
                                } else if (selectedFirstHalf) {
                                  // Incorrect Match - Reset
                                  setSelectedFirstHalf(null);
                                }
                              }}
                              disabled={isSolved}
                              className={`w-full p-4 rounded-xl border transition-all text-right font-bold uppercase tracking-widest ${
                                isSolved
                                  ? "bg-green-500/10 border-green-500/20 text-green-500/50"
                                  : "bg-white/5 border-white/10 text-white hover:bg-white/10"
                              }`}
                            >
                              _{half.text}
                              {isSolved && (
                                <span className="float-left text-xs">✓</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest animate-pulse">
                      {selectedFirstHalf
                        ? "Select matching suffix"
                        : "Select prefix fragment"}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIGHTS OUT OVERLAY */}
      <AnimatePresence>
        {room.subPhase === "LIGHTS_OUT" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-45 pointer-events-none bg-red-950/20 mix-blend-multiply"
          >
            <div className="absolute inset-0 bg-radial-[circle_at_center,transparent_40%,black_90%] opacity-80" />
            <div className="absolute inset-0 shadow-[inset_0_0_200px_rgba(239,68,68,0.1)] animate-pulse" />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showRoleCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-100 flex items-center justify-center p-6 bg-black/95 backdrop-blur-3xl"
          >
            <motion.div
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="max-w-md w-full bg-[#0a0a0a] border border-white/10 p-12 rounded-[3.5rem] shadow-2xl text-center flex flex-col items-center gap-8 relative overflow-hidden"
            >
              <div
                className={`absolute -top-24 -left-24 w-64 h-64 blur-[120px] rounded-full opacity-20 ${
                  me.role === "INFILTRATOR" || me.role === "ASSASSIN"
                    ? "bg-red-500"
                    : "bg-nexus-blue"
                }`}
              />

              <div className="text-sm font-black uppercase tracking-[0.5em] text-gray-500">
                Assignment
              </div>
              <div className="space-y-2">
                <h2
                  className={`text-5xl font-black italic uppercase tracking-tighter ${
                    me.role === "INFILTRATOR" || me.role === "ASSASSIN"
                      ? "text-red-500"
                      : "text-nexus-blue"
                  }`}
                >
                  {me.role}
                </h2>
                <div className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
                  Operation: Ghost Protocol
                </div>
              </div>

              <div className="text-gray-400 text-sm font-medium leading-relaxed max-w-xs">
                {me.role === "INFILTRATOR" &&
                  "Eliminate the crew during Lights Out. Sabotage systems by completing Tasks."}
                {me.role === "ASSASSIN" &&
                  "Know the Infiltrator. One precise kill available that bypasses Doctor protection."}
                {me.role === "SEER" &&
                  "Scan player roles during System Tasks. One scan per phase."}
                {me.role === "DOCTOR" &&
                  "Protect one crew member during Lights Out. One protection per phase."}
                {me.role === "SHERIFF" &&
                  "Authorized lethal force. If you kill a non-hostile, your mission ends."}
                {me.role === "DETECTIVE" &&
                  "Expert tracker. You see detailed movement logs during Lights Out."}
                {me.role === "SHAMAN" &&
                  "Cast a spell on a player during Lights Out. If they die, a spiritual link is established."}
                {me.role === "WITCH" &&
                  "Hex a player during System Tasks to block all abilities used on them. You must find your allies."}
                {me.role === "JESTER" &&
                  "Deceive everyone. If you complete all your tasks and get voted out during a meeting, you win alone."}
                {me.role === "CREW" &&
                  "Maintain ship systems. Identify anomalies and report them during meetings."}
              </div>

              {/* READINESS STATUS */}
              <div className="flex flex-col items-center gap-2">
                <div className="text-[10px] font-bold text-nexus-blue uppercase tracking-[0.3em]">
                  Readiness: {room.readyPlayers.length} / {room.players.length}
                </div>
                <div className="w-48 h-1 bg-white/5 rounded-full overflow-hidden border border-white/5">
                  <motion.div
                    className="h-full bg-nexus-blue shadow-[0_0_15px_rgba(59,130,246,0.5)]"
                    initial={{ width: 0 }}
                    animate={{
                      width: `${
                        (room.readyPlayers.length / room.players.length) * 100
                      }%`,
                    }}
                  />
                </div>
              </div>

              <button
                onClick={() => {
                  if (!room.readyPlayers.includes(me.id)) {
                    onAction("READY_TO_START");
                  } else {
                    setShowRoleCard(false);
                  }
                }}
                disabled={
                  room.readyPlayers.includes(me.id) &&
                  room.readyPlayers.length < room.players.length
                }
                className={`w-full py-5 rounded-[2rem] font-black uppercase tracking-widest transition-all ${
                  room.readyPlayers.includes(me.id)
                    ? "bg-gray-500/20 text-gray-500 border border-white/10 cursor-wait"
                    : me.role === "INFILTRATOR" || me.role === "ASSASSIN"
                      ? "bg-red-500 hover:bg-red-600 text-white shadow-[0_0_40px_rgba(239,68,68,0.2)]"
                      : "bg-nexus-blue hover:bg-blue-600 text-white shadow-[0_0_40px_rgba(59,130,246,0.2)]"
                }`}
              >
                {room.readyPlayers.includes(me.id)
                  ? room.readyPlayers.length < room.players.length
                    ? "Waiting for Crew..."
                    : "Mission Start"
                  : "Signal Ready"}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CONTEXTUAL ACTION BAR */}
      <div className="fixed bottom-10 right-10 z-60 flex flex-col items-end gap-6">
        {room.status === "PLAYING" && !me.isDead && (
          <div className="flex flex-col items-end gap-4">
            {/* Seer Scan Modal - Center Screen */}
            <AnimatePresence>
              {me.role === "SEER" &&
                room.subPhase === "TASKS" &&
                showSeerSignals && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-md"
                    onClick={() => setShowSeerSignals(false)}
                  >
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      className="bg-nexus-dark border-2 border-nexus-blue/50 rounded-[2rem] p-8 max-w-2xl w-full max-h-[80vh] overflow-y-auto relative"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Close Button */}
                      <button
                        onClick={() => setShowSeerSignals(false)}
                        className="absolute top-6 right-6 w-10 h-10 rounded-full bg-red-500/20 hover:bg-red-500/40 border border-red-500/50 flex items-center justify-center transition-all hover:scale-110 z-10"
                      >
                        <span className="text-red-500 text-xl font-bold">
                          ✕
                        </span>
                      </button>

                      {/* Header */}
                      <div className="text-center mb-8">
                        <div className="text-5xl mb-4">👁️</div>
                        <h2 className="text-2xl font-black text-nexus-blue uppercase tracking-wider mb-2">
                          Scan Local Signals
                        </h2>
                        <p className="text-sm text-gray-400">
                          Select a crew member to scan their identity
                        </p>
                      </div>

                      {/* Player List */}
                      <div className="space-y-3">
                        {localPlayers.length > 0 ? (
                          localPlayers.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => {
                                setScanTarget(p.id);
                                setShowSeerSignals(false);
                              }}
                              disabled={me.hasUsedAbilityThisPhase}
                              className="w-full flex items-center gap-4 p-4 bg-white/5 hover:bg-nexus-blue/20 border border-white/10 hover:border-nexus-blue/50 rounded-xl transition-all group disabled:opacity-30 disabled:grayscale disabled:cursor-not-allowed"
                            >
                              <div
                                className="w-12 h-12 rounded-lg flex items-center justify-center text-xl shadow-lg"
                                style={{ backgroundColor: p.color }}
                              >
                                {p.avatarId}
                              </div>
                              <div className="flex-1 text-left">
                                <div className="text-white font-black uppercase tracking-tight">
                                  {p.username}
                                </div>
                                <div className="text-xs text-gray-500 uppercase tracking-widest">
                                  {p.isDead ? "Deceased" : "Scan Unit"}
                                </div>
                              </div>
                              <div className="text-2xl opacity-50 group-hover:opacity-100 transition-opacity">
                                👁️
                              </div>
                            </button>
                          ))
                        ) : (
                          <div className="py-12 text-center border border-dashed border-white/10 rounded-xl">
                            <span className="text-sm text-gray-500 font-bold uppercase tracking-widest">
                              No Crew Nearby
                            </span>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  </motion.div>
                )}
            </AnimatePresence>

            <div className="flex gap-4">
              {/* Main Action Button */}
              {!me.isDead &&
                !isSpectating &&
                (((me.role === "INFILTRATOR" || me.role === "ASSASSIN") &&
                  room.subPhase === "LIGHTS_OUT") ||
                  !["INFILTRATOR", "ASSASSIN", "CREW"].includes(me.role)) && (
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      if (me.role === "INFILTRATOR" || me.role === "ASSASSIN") {
                        setShowKillModal(true);
                      } else if (
                        me.role === "SEER" &&
                        room.subPhase === "TASKS" &&
                        !me.hasUsedAbilityThisPhase
                      ) {
                        setShowSeerSignals((prev) => !prev);
                      }
                    }}
                    disabled={
                      me.role === "SEER" &&
                      (me.hasUsedAbilityThisPhase || room.subPhase !== "TASKS")
                    }
                    className={`w-28 h-28 rounded-full flex flex-col items-center justify-center gap-1 border-4 shadow-2xl transition-all group disabled:opacity-30 disabled:grayscale disabled:cursor-not-allowed ${
                      me.role === "INFILTRATOR" || me.role === "ASSASSIN"
                        ? "bg-red-500/10 border-red-500/40 text-red-500 hover:bg-red-500 hover:text-white shadow-[0_0_40px_rgba(239,68,68,0.1)]"
                        : "bg-nexus-blue/10 border-nexus-blue/40 text-nexus-blue hover:bg-nexus-blue hover:text-white shadow-[0_0_40px_rgba(59,130,246,0.1)]"
                    }`}
                  >
                    <div className="text-3xl transition-transform group-hover:rotate-12">
                      {me.role === "SEER" && "👁️"}
                      {me.role === "DOCTOR" && "🛡️"}
                      {me.role === "INFILTRATOR" && "🔪"}
                      {me.role === "ASSASSIN" && "🎯"}
                      {me.role === "SHERIFF" && "⚖️"}
                      {me.role === "DETECTIVE" && "🔍"}
                      {me.role === "CREW" && "🛠️"}
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest leading-none mt-1">
                      {me.role === "SEER"
                        ? "Scan"
                        : me.role === "DOCTOR"
                          ? "Shield"
                          : me.role === "INFILTRATOR"
                            ? "Kill"
                            : "Ability"}
                    </span>
                  </motion.button>
                )}
            </div>
          </div>
        )}
      </div>
      {/* TRAVEL OVERLAY */}
      <AnimatePresence>
        {isTraveling && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-100 bg-black/80 backdrop-blur-3xl flex flex-col items-center justify-center gap-8"
          >
            <div className="relative w-64 h-64">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 rounded-full border-t-2 border-nexus-blue"
              />
              <div className="absolute inset-4 rounded-full border border-white/5 flex items-center justify-center">
                <div className="text-4xl animate-pulse">🚀</div>
              </div>
            </div>
            <div className="text-center space-y-4">
              <h3 className="text-3xl font-black italic text-white uppercase tracking-tighter">
                Traveling to {travelRoom}
              </h3>
              <div className="flex gap-1 justify-center">
                {[1, 2, 3].map((i) => (
                  <motion.div
                    key={i}
                    animate={{ opacity: [0.2, 1, 0.2] }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      delay: i * 0.2,
                    }}
                    className="w-2 h-2 bg-nexus-blue rounded-full"
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* NOTIFICATION TOAST */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -50, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -50, x: "-50%" }}
            className="fixed top-24 left-1/2 z-100 flex items-start gap-4 p-4 bg-black/80 backdrop-blur-xl border border-nexus-blue/30 rounded-2xl shadow-2xl max-w-sm w-full"
          >
            <div className="text-2xl pt-1">
              {notification.type === "SYSTEM"
                ? "⚠️"
                : notification.isDropped
                  ? "📢"
                  : "📨"}
            </div>
            <div className="flex-1">
              <h4
                className={`text-xs font-black uppercase tracking-widest mb-1 ${
                  notification.type === "SYSTEM"
                    ? "text-yellow-500"
                    : "text-nexus-blue"
                }`}
              >
                {notification.type === "SYSTEM"
                  ? "System Alert"
                  : notification.isDropped
                    ? "Dropped Note Found"
                    : "Encrypted Signal"}
              </h4>
              <p className="text-sm font-medium text-gray-200 leading-relaxed italic">
                &quot;{notification.message}&quot;
              </p>
            </div>
            <button
              onClick={onClearNotification}
              className="text-gray-500 hover:text-white transition-colors"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* NOTE PASSING MODAL */}
      <AnimatePresence>
        {showNoteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-100 flex items-center justify-center bg-black/90 backdrop-blur-md p-6"
          >
            <div className="bg-nexus-dark border border-white/10 p-8 rounded-[2rem] max-w-md w-full relative">
              <button
                onClick={() => {
                  setShowNoteModal(false);
                  setNoteTarget(null);
                }}
                className="absolute top-6 right-6 text-gray-500 hover:text-white"
              >
                ✕
              </button>

              <h3 className="text-xl font-black uppercase tracking-tighter mb-2">
                Pass Encrypted Note
              </h3>
              <p className="text-xs text-gray-500 mb-6">
                Direct transmission to local units.
                <br />
                <span className="text-red-500/80">
                  Warning: High risk of interception in crowded rooms.
                </span>
              </p>

              {!noteTarget ? (
                <div className="space-y-2 max-h-48 overflow-y-auto mb-6 custom-scrollbar">
                  {localPlayers.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setNoteTarget(p.id)}
                      className="w-full p-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl flex items-center gap-3 transition-all"
                    >
                      <div
                        className="w-8 h-8 rounded-lg"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="text-sm font-bold text-white uppercase italic">
                        {p.username}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mb-6">
                  <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg"
                        style={{
                          backgroundColor:
                            localPlayers.find((lp) => lp.id === noteTarget)
                              ?.color || "#555",
                        }}
                      />
                      <span className="text-sm font-black text-nexus-blue uppercase italic">
                        {localPlayers.find((lp) => lp.id === noteTarget)
                          ?.username || "Unknown"}
                      </span>
                    </div>
                    <button
                      onClick={() => setNoteTarget(null)}
                      className="text-[10px] font-bold text-gray-500 hover:text-white uppercase"
                    >
                      Change
                    </button>
                  </div>
                  <textarea
                    value={noteMessage}
                    onChange={(e) => setNoteMessage(e.target.value)}
                    placeholder="Type your secret message..."
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-sm min-h-[100px] focus:outline-none focus:border-nexus-blue/50"
                    maxLength={100}
                  />
                </div>
              )}

              <button
                onClick={() => {
                  if (noteTarget && noteMessage.trim()) {
                    onAction("PASS_NOTE", {
                      targetId: noteTarget,
                      message: noteMessage,
                    });
                    setNoteMessage("");
                    setShowNoteModal(false);
                    setNoteTarget(null);
                  }
                }}
                disabled={!noteTarget || !noteMessage.trim()}
                className="w-full py-4 bg-nexus-blue text-black font-black uppercase tracking-widest rounded-xl hover:bg-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Transmit
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SHAMAN GRAVE COMMUNICATION MODAL */}
      <AnimatePresence>
        {((me.role === "SHAMAN" &&
          me.spellTargetId &&
          room.players.find((p) => p.id === me.spellTargetId)?.isDead) ||
          (me.isDead && room.players.find((p) => p.spellTargetId === me.id))) &&
          !hasSentGraveMessage && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-200 flex items-center justify-center bg-black/95 backdrop-blur-2xl"
            >
              <div className="bg-nexus-dark border border-amber-500/30 p-12 rounded-[3.5rem] max-w-lg w-full text-center relative overflow-hidden">
                <div className="absolute inset-0 bg-radial-[circle_at_center,rgba(245,158,11,0.05)_0%,transparent_70%]" />

                <div className="text-6xl mb-6">✨</div>
                <h3 className="text-3xl font-black italic text-white uppercase tracking-tighter mb-4">
                  Spiritual Link established
                </h3>
                <p className="text-sm text-gray-400 font-medium mb-8 italic">
                  &quot;The veil thins. You have one chance to speak across the
                  void.&quot;
                </p>

                <textarea
                  value={graveChatText}
                  onChange={(e) => setGraveChatText(e.target.value)}
                  placeholder="Whisper into the void..."
                  className="w-full bg-amber-500/5 border border-amber-500/20 rounded-2xl p-6 text-white placeholder:text-gray-600 focus:outline-none focus:border-amber-500/50 mb-8 min-h-[120px]"
                  maxLength={150}
                />

                <div className="flex gap-4">
                  <button
                    onClick={() => setHasSentGraveMessage(true)}
                    className="flex-1 py-4 text-gray-500 font-bold uppercase tracking-widest hover:text-white transition-colors"
                  >
                    Remain Silent
                  </button>
                  <button
                    onClick={() => {
                      if (graveChatText.trim()) {
                        const targetId =
                          me.role === "SHAMAN"
                            ? me.spellTargetId
                            : room.players.find(
                                (p) => p.spellTargetId === me.id,
                              )?.id;
                        if (targetId) {
                          onAction("SHAMAN_MESSAGE", {
                            targetId,
                            text: graveChatText,
                          });
                        }
                        setHasSentGraveMessage(true);
                      }
                    }}
                    disabled={!graveChatText.trim()}
                    className="flex-3 py-4 bg-amber-500 text-black font-black uppercase tracking-widest rounded-2xl hover:bg-amber-400 transition-all shadow-xl disabled:opacity-50"
                  >
                    Send Whisper
                  </button>
                </div>
              </div>
            </motion.div>
          )}
      </AnimatePresence>

      {/* MISSION GUIDE MODAL */}
      <AnimatePresence>
        {showHowToModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-500 flex items-center justify-center bg-black/90 backdrop-blur-xl p-6"
          >
            <div className="bg-nexus-dark border border-white/10 p-12 rounded-[3.5rem] max-w-2xl w-full relative max-h-[85vh] overflow-y-auto custom-scrollbar">
              <button
                onClick={() => setShowHowToModal(false)}
                className="absolute top-8 right-8 text-gray-500 hover:text-white text-xl"
              >
                ✕
              </button>

              <div className="text-center mb-12">
                <h2 className="text-4xl font-black italic text-white uppercase tracking-tighter mb-2">
                  Mission <span className="text-nexus-blue">Briefing</span>
                </h2>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">
                  Confidential Data • Authorized Personnel Only
                </p>
              </div>

              <div className="space-y-12">
                {/* Good Team */}
                <div className="space-y-4">
                  <h3 className="text-nexus-blue font-black uppercase tracking-widest text-xs flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-nexus-blue" />
                    Good Team (Crew)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      {
                        name: "Seer",
                        icon: "👁️",
                        desc: "Scan roles during Task phase.",
                      },
                      {
                        name: "Doctor",
                        icon: "🛡️",
                        desc: "Protect crew during Lights Out.",
                      },
                      {
                        name: "Sheriff",
                        icon: "⚖️",
                        desc: "Lethal force authorized (use wisely).",
                      },
                      {
                        name: "Detective",
                        icon: "🔍",
                        desc: "Track movement logs during Lights Out.",
                      },
                      {
                        name: "Shaman",
                        icon: "✨",
                        desc: "Establish spiritual links with the dead.",
                      },
                      {
                        name: "Crew",
                        icon: "🛠️",
                        desc: "Complete tasks to stay alive and call meetings.",
                      },
                    ].map((role) => (
                      <div
                        key={role.name}
                        className="p-4 bg-white/5 rounded-2xl border border-white/5"
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-xl">{role.icon}</span>
                          <span className="font-bold text-white uppercase text-xs">
                            {role.name}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-400 font-medium">
                          {role.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Evil Team */}
                <div className="space-y-4">
                  <h3 className="text-red-500 font-black uppercase tracking-widest text-xs flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                    Evil Team (Infiltrators)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      {
                        name: "Infiltrator",
                        icon: "🔪",
                        desc: "Primary executioner during Lights Out.",
                      },
                      {
                        name: "Assassin",
                        icon: "🎯",
                        desc: "Specialized kill that bypasses protection.",
                      },
                      {
                        name: "Witch",
                        icon: "🔮",
                        desc: "Hex players to block all incoming abilities.",
                      },
                    ].map((role) => (
                      <div
                        key={role.name}
                        className="p-4 bg-red-500/5 rounded-2xl border border-red-500/10"
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-xl">{role.icon}</span>
                          <span className="font-bold text-white uppercase text-xs">
                            {role.name}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-400 font-medium">
                          {role.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Wildcard */}
                <div className="space-y-4">
                  <h3 className="text-yellow-500 font-black uppercase tracking-widest text-xs flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
                    Wildcard (Neutral)
                  </h3>
                  <div className="p-4 bg-yellow-500/5 rounded-2xl border border-yellow-500/10">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-xl">🤡</span>
                      <span className="font-bold text-white uppercase text-xs">
                        Jester
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-400 font-medium">
                      Complete all tasks, then get yourself voted out to win
                      alone.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KILL LIST MODAL */}
      <AnimatePresence>
        {showKillModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-100 flex items-center justify-center bg-black/90 backdrop-blur-md p-6"
          >
            <div className="bg-nexus-dark border border-red-500/30 p-8 rounded-[2rem] max-w-md w-full relative">
              <button
                onClick={() => setShowKillModal(false)}
                className="absolute top-6 right-6 text-gray-500 hover:text-white"
              >
                ✕
              </button>

              <h3 className="text-xl font-black uppercase tracking-tighter mb-2 text-red-500">
                Select Target
              </h3>
              <p className="text-xs text-gray-500 mb-6">
                Eliminate crew in {me.currentRoom}
              </p>

              <div className="flex flex-col gap-3">
                {localPlayers.filter((p) => !p.isDead).length > 0 ? (
                  localPlayers
                    .filter((p) => !p.isDead)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-4 p-4 bg-white/5 border border-white/10 rounded-xl transition-all"
                      >
                        <div
                          className="w-10 h-10 rounded-lg flex items-center justify-center text-lg shadow-lg"
                          style={{ backgroundColor: p.color }}
                        >
                          😱
                        </div>
                        <div className="text-left flex-1">
                          <div className="font-bold text-white uppercase italic tracking-tight">
                            {p.username}
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onAction("KILL_VOTE", p.id);
                            setShowKillModal(false);
                          }}
                          className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all shadow-lg active:scale-95"
                        >
                          Eliminate
                        </button>
                      </div>
                    ))
                ) : (
                  <div className="py-8 text-center border border-dashed border-white/10 rounded-xl">
                    <span className="text-xs text-gray-500 font-bold uppercase tracking-widest">
                      No Targets in Range
                    </span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* SCANNING MODAL */}
      <AnimatePresence>
        {scanTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-100 flex items-center justify-center bg-black/90 backdrop-blur-md"
          >
            <div className="bg-nexus-dark border border-nexus-blue/30 p-8 rounded-[2rem] w-full max-w-sm text-center relative overflow-hidden">
              {/* Background Grid Animation */}
              <div className="absolute inset-0 opacity-10 bg-[linear-gradient(rgba(59,130,246,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.5)_1px,transparent_1px)] bg-size-[20px_20px]" />

              <h3 className="text-xl font-black text-white italic uppercase mb-2 relative z-10">
                Scanning Target...
              </h3>
              <p className="text-[10px] font-bold text-nexus-blue uppercase tracking-widest mb-8 relative z-10">
                {room.players.find((p) => p.id === scanTarget)?.username ||
                  "Unknown"}
              </p>

              <div className="flex flex-col items-center gap-4 relative z-10">
                {/* Progress Ring or Bar */}
                <div className="w-full h-4 bg-black rounded-full border border-white/10 overflow-hidden mb-4">
                  <motion.div
                    className="h-full bg-nexus-blue shadow-[0_0_15px_#3b82f6]"
                    style={{ width: `${scanProgress}%` }}
                  />
                </div>

                <button
                  onPointerDown={() => setIsScanning(true)}
                  onPointerUp={() => setIsScanning(false)}
                  onPointerLeave={() => setIsScanning(false)}
                  className="w-24 h-24 rounded-full bg-nexus-blue/10 border-2 border-nexus-blue flex flex-col items-center justify-center gap-1 active:scale-95 transition-all select-none touch-none hover:bg-nexus-blue/20 shadow-[0_0_30px_rgba(59,130,246,0.2)]"
                >
                  <span className="text-2xl">👁️</span>
                  <span className="text-[8px] font-black uppercase tracking-widest">
                    HOLD
                  </span>
                </button>
              </div>

              <button
                onClick={() => setScanTarget(null)}
                className="absolute top-4 right-4 text-white/30 hover:text-white z-20"
              >
                ✕
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ScanResultModal
        scanResult={scanResult}
        onClose={() => setScanResult(null)}
      />

      {/* GAME OVER MODAL for JESTER */}
      <AnimatePresence>
        {room.status === "LOBBY" &&
          room.messages.some((m) => m.text.includes("JESTER WIN")) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="fixed inset-0 z-1000 bg-yellow-500/90 backdrop-blur-2xl flex flex-col items-center justify-center p-12 text-center"
            >
              <motion.div
                initial={{ scale: 0.5, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                className="text-9xl mb-12"
              >
                🤡
              </motion.div>
              <h1 className="text-7xl font-black text-black italic uppercase tracking-tighter mb-4">
                Jester Victory
              </h1>
              <p className="text-black font-bold uppercase tracking-[0.5em] text-xl mb-12">
                All Units Failed • Tricked by the clown
              </p>
              <button
                onClick={() => onAction("READY_TO_START")}
                className="px-12 py-6 bg-black text-white font-black uppercase tracking-widest rounded-full hover:scale-110 transition-transform"
              >
                Return to Lobby
              </button>
            </motion.div>
          )}
      </AnimatePresence>

      {/* MEETING UI - FULL SCREEN OVERLAY */}
      <AnimatePresence>
        {room.status === "MEETING" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-500 bg-black bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] overflow-y-auto md:overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="p-4 md:p-8 bg-nexus-dark/80 backdrop-blur-xl border-b border-white/10 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0">
              <div className="flex flex-col text-center md:text-left">
                <h1 className="text-2xl md:text-4xl font-black italic text-white uppercase tracking-tighter shadow-2xl">
                  Emergency <span className="text-yellow-500">Meeting</span>
                </h1>
                <p className="text-[10px] md:text-xs font-bold text-gray-500 uppercase tracking-widest mt-1">
                  Location: Ship Cafeteria • Status: Deliberation
                </p>
              </div>
              <div className="flex items-center gap-4 md:gap-6">
                <div className="flex flex-col items-center md:items-end">
                  <span className="text-[8px] md:text-[10px] font-black text-nexus-blue uppercase tracking-widest leading-none mb-1">
                    Discussion Timer
                  </span>
                  <div className="text-xl md:text-3xl font-black tabular-nums text-white">
                    {Math.floor(room.phaseTimer / 60)}:
                    {(room.phaseTimer % 60).toString().padStart(2, "0")}
                  </div>
                </div>
                <div className="hidden md:block w-px h-12 bg-white/10" />
                <div className="flex flex-col items-start px-4 py-1.5 md:px-6 md:py-2 bg-nexus-blue/10 border border-nexus-blue/30 rounded-2xl">
                  <span className="text-[8px] font-black text-nexus-blue uppercase tracking-widest mb-1">
                    System Alert
                  </span>
                  <span className="text-[10px] md:text-xs font-bold text-white uppercase">
                    Comms Active
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
              {/* Left Side: Crew List & Voting */}
              <div className="w-full md:w-1/2 p-4 md:p-8 overflow-y-auto space-y-4 bg-black/40 border-b md:border-b-0 md:border-r border-white/5 h-[400px] md:h-auto md:flex-1 md:min-h-0">
                <h3 className="text-sm font-black text-white uppercase tracking-widest mb-6 flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-nexus-blue animate-pulse" />
                  Select to Vote
                </h3>
                <div className="grid grid-cols-1 gap-3">
                  {room.players.map((p) => {
                    const voteCount = Object.values(room.votes || {}).filter(
                      (v) => v === p.id,
                    ).length;
                    const hasVoted = !!(room.votes || {})[me.id];
                    const amIVotingForThis = (room.votes || {})[me.id] === p.id;

                    return (
                      <motion.button
                        key={p.id}
                        whileHover={
                          !hasVoted && !p.isDead ? { scale: 1.02, x: 5 } : {}
                        }
                        whileTap={!hasVoted && !p.isDead ? { scale: 0.98 } : {}}
                        disabled={hasVoted || p.isDead || me.id === p.id}
                        onClick={() => onAction("CAST_VOTE", p.id)}
                        className={`w-full p-5 rounded-2xl flex items-center gap-6 border-2 transition-all relative overflow-hidden group ${
                          p.isDead
                            ? "bg-red-900/10 border-red-500/20 opacity-40 grayscale"
                            : amIVotingForThis
                              ? "bg-red-500/20 border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.2)]"
                              : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20"
                        }`}
                      >
                        <div
                          className="w-16 h-16 rounded-xl flex items-center justify-center text-3xl shadow-2xl relative z-10"
                          style={{ backgroundColor: p.color }}
                        >
                          {p.avatarId}
                          {p.isDead && (
                            <div className="absolute inset-0 bg-red-900/80 flex items-center justify-center rounded-xl">
                              💀
                            </div>
                          )}
                        </div>
                        <div className="flex-1 text-left relative z-10">
                          <div className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
                            <span>{p.username}</span>
                            {p.id === me.id && (
                              <span className="px-2 py-0.5 bg-nexus-blue text-[8px] rounded-full">
                                YOU
                              </span>
                            )}
                            {p.isRevealed && !p.isDead && (
                              <span className="text-[10px] bg-nexus-blue/20 text-nexus-blue px-2 py-0.5 rounded-lg border border-nexus-blue/30 animate-pulse">
                                {p.role}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                            {p.isDead ? (
                              <span className="text-red-500">
                                Static - Unit Lost
                              </span>
                            ) : p.isRevealed ? (
                              <span className="text-nexus-blue flex items-center gap-1">
                                <span className="w-1 h-1 rounded-full bg-nexus-blue animate-pulse" />
                                Revealed: {p.role}
                              </span>
                            ) : (
                              <span className="text-gray-500">
                                Biological Signature Detected
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Vote Indicators */}
                        <div className="flex gap-1">
                          {Array.from({ length: voteCount }).map((_, i) => (
                            <motion.div
                              key={i}
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_10px_#ef4444]"
                            />
                          ))}
                        </div>

                        {p.isDead && (
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-red-500/10 text-6xl font-black uppercase italic pointer-events-none select-none">
                            LOST
                          </div>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Right Side: Public Chat */}
              <div className="w-full md:w-1/2 flex flex-col bg-nexus-dark/30 relative h-[450px] md:h-auto md:flex-1 md:min-h-0">
                <div className="p-6 border-b border-white/10 flex justify-between items-center">
                  <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    Secure Ship Channel
                  </h3>
                </div>

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 flex flex-col">
                  {room.messages?.length > 0 ? (
                    room.messages.map((msg) => {
                      const isMe = msg.senderId === me.id;
                      const sender = room.players.find(
                        (p) => p.id === msg.senderId,
                      );
                      return (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, x: isMe ? 20 : -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          className={`flex flex-col ${
                            isMe
                              ? "items-end text-right"
                              : "items-start text-left"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1 px-1">
                            {!isMe && (
                              <div
                                className="w-4 h-4 rounded-full"
                                style={{
                                  backgroundColor: sender?.color || "#fff",
                                }}
                              />
                            )}
                            <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                              {msg.senderName} •{" "}
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <div
                            className={`px-4 py-3 rounded-2xl max-w-sm text-sm font-medium shadow-xl border ${
                              isMe
                                ? "bg-nexus-blue text-black border-nexus-blue/20 rounded-tr-none"
                                : "bg-white/5 text-white border-white/10 rounded-tl-none"
                            }`}
                          >
                            {msg.text}
                          </div>
                        </motion.div>
                      );
                    })
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center opacity-20">
                      <div className="text-6xl mb-4">💬</div>
                      <p className="text-sm font-black uppercase tracking-widest italic">
                        Channel Idle...
                        <br />
                        Await Deliberation
                      </p>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat Input */}
                <div className="p-4 md:p-8 bg-black/40 backdrop-blur-3xl border-t border-white/10 shrink-0">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (chatInput.trim()) {
                        onAction("SEND_MESSAGE", chatInput);
                        setChatInput("");
                      }
                    }}
                    className="flex gap-2 md:gap-4"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Enter decryption stream..."
                      className="flex-1 bg-black/60 border border-white/10 rounded-xl md:rounded-2xl px-4 md:px-6 py-3 md:py-4 text-xs md:text-sm font-medium focus:outline-none focus:border-nexus-blue/50 focus:shadow-[0_0_30px_rgba(59,130,246,0.1)] transition-all placeholder:text-gray-600"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim()}
                      className="px-4 md:px-8 bg-nexus-blue text-black font-black uppercase text-[10px] md:text-xs tracking-widest rounded-xl md:rounded-2xl hover:bg-white transition-all shadow-[0_0_30px_rgba(59,130,246,0.2)] active:scale-95 disabled:opacity-30 disabled:grayscale"
                    >
                      Send
                    </button>
                  </form>
                </div>
              </div>
            </div>
            {/* Bottom Footer */}
            <div className="p-4 bg-black/80 backdrop-blur-xl border-t border-white/5 text-center">
              <span className="text-[8px] font-black text-gray-700 uppercase tracking-[1em]">
                Secure Line Encrypted • Transmission Phase: Operational
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {sidebarsOpen.right && (
          <motion.div
            initial={{ x: 320 }}
            animate={{ x: 0 }}
            exit={{ x: 320 }}
            className="w-80 bg-nexus-dark/95 backdrop-blur-2xl border-l border-white/10 p-4 flex flex-col gap-3 fixed right-0 top-0 h-full z-100 overflow-y-auto shadow-2xl"
          >
            <button
              onClick={() =>
                setSidebarsOpen((prev) => ({ ...prev, right: false }))
              }
              className="absolute top-4 left-4 p-2 hover:bg-white/5 rounded-lg text-xs z-50 text-gray-500 hover:text-white transition-colors"
            >
              →
            </button>
            <div className="mt-12">
              <h3 className="text-[10px] font-black text-nexus-blue uppercase tracking-widest mb-6 border-b border-nexus-blue/20 pb-4 flex justify-between items-center">
                <span>Visual Contact</span>
                <span className="text-nexus-blue/50">
                  {localPlayers.length} Nearby
                </span>
              </h3>
              <div className="space-y-4">
                {!isInsideRoom ? (
                  <div className="py-12 border border-dashed border-white/10 rounded-2xl text-center bg-white/5">
                    <div className="text-2xl mb-2">📡</div>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] px-4">
                      Visual Contact Offline - Access Sector for Manifest
                    </p>
                  </div>
                ) : room.subPhase === "LIGHTS_OUT" ? (
                  <div className="py-12 border border-dashed border-red-500/20 rounded-2xl text-center bg-red-500/5 animate-pulse">
                    <div className="text-2xl mb-2">🚫</div>
                    <p className="text-[10px] font-bold text-red-500 uppercase tracking-[0.2em]">
                      Comms Offline
                    </p>
                  </div>
                ) : (
                  localPlayers.map((player: InfiltratorPlayer) => (
                    <div
                      key={player.id}
                      className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/5 group transition-all"
                    >
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center text-xl shadow-lg relative shrink-0"
                        style={{ backgroundColor: player.color }}
                      >
                        {player.avatarId || "👤"}
                        {player.isDead && (
                          <div className="absolute inset-0 bg-red-900/80 flex items-center justify-center rounded-xl">
                            💀
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <div className="text-white font-black uppercase italic tracking-tighter flex items-center gap-2 truncate">
                            <span className="truncate">{player.username}</span>
                            {player.isRevealed && !player.isDead && (
                              <span
                                className={`text-[8px] font-black px-2 py-0.5 rounded-full border animate-pulse shrink-0 ${
                                  player.role === "INFILTRATOR" ||
                                  player.role === "ASSASSIN"
                                    ? "bg-red-500/20 text-red-500 border-red-500/30"
                                    : "bg-nexus-blue/20 text-nexus-blue border-nexus-blue/30"
                                }`}
                              >
                                {player.role}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-between items-center mt-1">
                          <div className="text-[8px] font-bold uppercase tracking-widest truncate">
                            {player.isRevealed ? (
                              <span
                                className={
                                  player.role === "INFILTRATOR" ||
                                  player.role === "ASSASSIN"
                                    ? "text-red-500"
                                    : "text-nexus-blue"
                                }
                              >
                                Revealed: {player.role}
                              </span>
                            ) : player.isDead ? (
                              <span className="text-red-500 font-black">
                                DECEASED
                              </span>
                            ) : (
                              <span className="text-gray-500">
                                {player.currentRoom || "Unknown Sector"}
                              </span>
                            )}
                          </div>
                          {/* Ability Actions - Only if in same room for local actions */}
                          {!player.isDead &&
                            player.id !== me.id &&
                            !me.isDead &&
                            !isSpectating &&
                            isInsideRoom &&
                            player.currentRoom === me.currentRoom && (
                              <div className="flex gap-2">
                                {me.role === "WITCH" &&
                                  !me.hasUsedAbilityThisPhase && (
                                    <button
                                      onClick={() =>
                                        onAction("USE_ABILITY", player.id)
                                      }
                                      className="text-[10px] bg-purple-500/20 hover:bg-purple-500/40 p-1.5 rounded-lg transition-colors border border-purple-500/30 text-purple-500"
                                      title="Hex (Block Abilities)"
                                    >
                                      🔮
                                    </button>
                                  )}
                                {me.role === "SHAMAN" &&
                                  room.subPhase === "LIGHTS_OUT" &&
                                  !me.hasUsedAbilityThisPhase && (
                                    <button
                                      onClick={() =>
                                        onAction("USE_ABILITY", player.id)
                                      }
                                      className="text-[10px] bg-amber-500/20 hover:bg-amber-500/40 p-1.5 rounded-lg transition-colors border border-amber-500/30 text-amber-500"
                                      title="Cast Spell"
                                    >
                                      ✨
                                    </button>
                                  )}
                                {me.role === "DOCTOR" &&
                                  !me.hasUsedAbilityThisPhase && (
                                    <button
                                      onClick={() =>
                                        onAction("USE_ABILITY", player.id)
                                      }
                                      className="text-[10px] bg-green-500/20 hover:bg-green-500/40 p-1.5 rounded-lg transition-colors border border-green-500/30 text-green-500"
                                      title="Protect"
                                    >
                                      🛡️
                                    </button>
                                  )}
                                {(me.role === "ASSASSIN" ||
                                  me.role === "SHERIFF") &&
                                  !me.hasUsedOneTimeAbility && (
                                    <button
                                      onClick={() =>
                                        onAction("USE_ABILITY", player.id)
                                      }
                                      className="text-[10px] bg-red-500/20 hover:bg-red-500/40 p-1.5 rounded-lg transition-colors border border-red-500/30 text-red-500"
                                      title="Eliminate"
                                    >
                                      🔫
                                    </button>
                                  )}
                              </div>
                            )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* DETECTIVE MOVEMENT LOGS */}
            {me.role === "DETECTIVE" && (
              <div className="flex-1 flex flex-col min-h-0 pt-6">
                <h3 className="text-[10px] font-black text-nexus-blue uppercase tracking-widest mb-4 border-t border-white/5 pt-6 flex items-center justify-between">
                  <span>Tracking Logs</span>
                  <span className="text-nexus-blue/50 text-[8px]">
                    Live Feed
                  </span>
                </h3>
                <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                  {room.movementLogs
                    .slice(-20)
                    .reverse()
                    .map((log, idx) => {
                      const p = room.players.find(
                        (pl) => pl.id === log.playerId,
                      );
                      return (
                        <div
                          key={idx}
                          className="p-3 bg-white/5 border border-white/5 rounded-xl flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase text-white/80">
                              {p?.username || "Unknown"}
                            </span>
                            <span className="text-[8px] font-medium text-gray-500">
                              {new Date(log.timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit",
                              })}
                            </span>
                          </div>
                          <div className="text-[8px] font-bold text-nexus-blue uppercase tracking-widest">
                            Entered {log.room}
                          </div>
                        </div>
                      );
                    })}
                  {room.movementLogs.length === 0 && (
                    <div className="text-center py-8 opacity-20 italic text-[10px] font-bold uppercase tracking-widest">
                      No movement detected
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* SPECTATE CONTROLS */}
      <AnimatePresence>
        {isSpectating && (
          <motion.div
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            exit={{ y: 100 }}
            className="fixed bottom-12 left-1/2 -translate-x-1/2 z-200 flex items-center gap-8 bg-black/80 backdrop-blur-2xl px-8 py-4 rounded-3xl border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)]"
          >
            <button
              onClick={handleSpectatePrev}
              className="w-12 h-12 rounded-xl bg-white/5 hover:bg-nexus-blue hover:text-black transition-all flex items-center justify-center text-xl font-black group"
            >
              <span className="group-hover:-translate-x-1 transition-transform">
                ←
              </span>
            </button>
            <div className="text-center min-w-[200px]">
              <p className="text-[10px] font-black text-nexus-blue uppercase tracking-widest mb-1">
                Spectating
              </p>
              <p className="text-xl font-black text-white italic uppercase truncate">
                {room.players.find((p) => p.id === spectateTargetId)
                  ?.username || "..."}
              </p>
            </div>
            <button
              onClick={handleSpectateNext}
              className="w-12 h-12 rounded-xl bg-white/5 hover:bg-nexus-blue hover:text-black transition-all flex items-center justify-center text-xl font-black group"
            >
              <span className="group-hover:translate-x-1 transition-transform">
                →
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DEATH SCREEN */}
      <AnimatePresence>
        {me.isDead && !isSpectating && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-2000 bg-black/95 backdrop-blur-3xl flex flex-col items-center justify-center p-8 text-center"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="max-w-md w-full"
            >
              <div className="w-24 h-24 bg-red-500/10 border-4 border-red-500/20 rounded-full flex items-center justify-center text-4xl mb-8 mx-auto animate-pulse">
                💀
              </div>
              <h1 className="text-5xl font-black text-white italic uppercase tracking-tighter mb-4">
                Lifeform Lost
              </h1>
              <p className="text-gray-500 font-bold uppercase tracking-[0.3em] mb-12 text-sm">
                Biological Signature Terminated
              </p>

              <div className="grid grid-cols-1 gap-4">
                <button
                  onClick={() => {
                    setIsSpectating(true);
                    if (alivePlayers.length > 0) {
                      setSpectateTargetId(alivePlayers[0].id);
                    }
                  }}
                  className="w-full py-4 bg-nexus-blue hover:bg-white text-black font-black uppercase tracking-widest rounded-2xl transition-all shadow-[0_0_30px_rgba(59,130,246,0.5)] active:scale-95 flex items-center justify-center gap-3 border-2 border-white/20"
                >
                  <span className="text-xl">📡</span> Enter Spectate Mode
                </button>
                <button
                  onClick={onLeaveRequest}
                  className="w-full py-4 bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest rounded-2xl hover:bg-red-500 hover:border-red-500 transition-all active:scale-95 flex items-center justify-center gap-3"
                >
                  🚪 Abandon Mission
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
