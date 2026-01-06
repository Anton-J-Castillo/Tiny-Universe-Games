"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  InfiltratorPlayer,
  InfiltratorRoom,
  InfiltratorTask,
  InfiltratorNotification,
} from "./types";

interface InfiltratorGameUIProps {
  me: InfiltratorPlayer;
  onAction: (action: string, payload?: unknown) => void;
  notification: InfiltratorNotification | null;
  onClearNotification: () => void;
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
}: InfiltratorGameUIProps & { room: InfiltratorRoom }) {
  const router = useRouter();
  const [isInsideRoom, setIsInsideRoom] = useState(false);
  const [sidebarsOpen, setSidebarsOpen] = useState({ left: true, right: true });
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
  const [noteTarget, setNoteTarget] = useState<string | null>(null);
  const [noteMessage, setNoteMessage] = useState("");

  // Trigger role card on game start
  React.useEffect(() => {
    if (room.status === "PLAYING" && !hasSeenRole) {
      setShowRoleCard(true);
      setHasSeenRole(true);
    }
  }, [room.status, hasSeenRole]);

  React.useEffect(() => {
    if (activeTask?.type === "auth") {
      const target = Array.from(
        { length: 8 },
        () => authIcons[Math.floor(Math.random() * authIcons.length)]
      );
      setTargetAuth(target);
      setAuthSequence([]);
    } else if (activeTask?.type === "reaction") {
      setReactionCount(0);
    } else if (activeTask?.type === "instructed") {
      setInstructStep(0);
      setInstructTotalSteps(6); //~15 seconds total
      setInstructCurrentAction("CLICK");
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
          actions[Math.floor(Math.random() * actions.length)]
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
      Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2)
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
      handleTravel(roomName);
    }
  };

  // Filter players in the same room
  const localPlayers = room.players.filter(
    (p: InfiltratorPlayer) => p.currentRoom === me.currentRoom && p.id !== me.id
  );

  // Tasks for this specific room
  const roomTasks = me.tasks.filter((t) => t.room === me.currentRoom);
  return (
    <div className="flex h-screen w-full bg-black overflow-hidden relative selection:bg-nexus-blue/30">
      {/* SIDEBAR TOGGLE BUTTONS */}
      <div className="absolute top-4 left-4 z-60 flex gap-2">
        <button
          onClick={() =>
            setSidebarsOpen((prev) => ({ ...prev, left: !prev.left }))
          }
          className="p-3 bg-black/40 border border-white/10 rounded-xl hover:bg-white/5 transition-colors"
          title="Toggle Tasks"
        >
          {sidebarsOpen.left ? "📂" : "📁"}
        </button>
      </div>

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
                    (p) => p.currentRoom === roomNode.name && !p.isDead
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
              <button
                onClick={() => setIsInsideRoom(false)}
                className="group flex items-center gap-4 bg-black/40 hover:bg-white/10 border border-white/10 backdrop-blur-xl px-6 py-3 rounded-2xl transition-all hover:scale-105 active:scale-95"
              >
                <span className="text-xl group-hover:-translate-x-1 transition-transform"></span>
                <span className="text-[10px] font-black uppercase tracking-widest">
                  Exit to Map
                </span>
              </button>
            </div>

            {/* CENTER CONTENT - TASKS */}
            <div className="flex-1 flex flex-col items-center justify-center p-12 relative">
              <div className="mb-12 text-center pointer-events-none">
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
                      onClick={() => !task.completed && setActiveTask(task)}
                      disabled={task.completed}
                      className={`relative aspect-3/2 flex flex-col items-center justify-center gap-6 rounded-[2.5rem] border-2 transition-all p-8 group ${
                        task.completed
                          ? "bg-green-500/10 border-green-500/20 opacity-50 cursor-default"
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

            {/* RIGHT SIDEBAR - LOCAL PLAYERS (COLLAPSIBLE) */}
            <AnimatePresence>
              {sidebarsOpen.right && (
                <motion.div
                  initial={{ x: 320 }}
                  animate={{ x: 0 }}
                  exit={{ x: 320 }}
                  className="w-80 bg-nexus-dark/50 backdrop-blur-2xl border-l border-white/10 p-10 flex flex-col gap-8 relative z-40"
                >
                  <button
                    onClick={() =>
                      setSidebarsOpen((prev) => ({ ...prev, right: false }))
                    }
                    className="absolute top-4 left-4 p-2 hover:bg-white/5 rounded-lg text-xs"
                  >
                    →
                  </button>
                  <div>
                    <h3 className="text-[10px] font-black text-nexus-blue uppercase tracking-widest mb-6 border-b border-nexus-blue/20 pb-4">
                      Visual Contact
                    </h3>
                    <div className="space-y-4">
                      {localPlayers.length > 0 ? (
                        localPlayers.map((player: InfiltratorPlayer) => (
                          <div
                            key={player.id}
                            className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/5 group transition-all"
                          >
                            <div
                              className="w-12 h-12 rounded-xl flex items-center justify-center text-xl shadow-lg"
                              style={{ backgroundColor: player.color }}
                            >
                              👤
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center justify-between">
                                <div className="text-white font-black uppercase italic tracking-tighter">
                                  {player.username}
                                </div>
                                {player.isRevealed && (
                                  <span className="text-[8px] font-black text-nexus-blue bg-nexus-blue/20 px-2 py-0.5 rounded-full border border-nexus-blue/30 animate-pulse">
                                    REVEALED
                                  </span>
                                )}
                              </div>
                              <div className="flex justify-between items-center mt-1">
                                <div className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">
                                  {player.isRevealed
                                    ? player.role
                                    : player.isDead
                                    ? "DECEASED"
                                    : "CREW MEMBER"}
                                </div>
                                <button
                                  onClick={() => {
                                    setNoteTarget(player.id);
                                    setShowNoteModal(true);
                                  }}
                                  className="text-[10px] bg-white/10 hover:bg-white/20 p-1.5 rounded-lg transition-colors"
                                  title="Pass Note"
                                >
                                  📨
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="py-12 border border-dashed border-white/10 rounded-2xl text-center">
                          <p className="text-[10px] font-bold text-gray-600 uppercase tracking-[0.2em]">
                            Area Empty
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* DETECTIVE MOVEMENT LOGS */}
                  {me.role === "DETECTIVE" && (
                    <div className="flex-1 flex flex-col min-h-0">
                      <h3 className="text-[10px] font-black text-nexus-blue uppercase tracking-widest mb-4 border-t border-white/5 pt-6">
                        Tracking Logs
                      </h3>
                      <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                        {room.movementLogs
                          .slice(-20)
                          .reverse()
                          .map((log, idx) => {
                            const p = room.players.find(
                              (pl) => pl.id === log.playerId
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
                                    {new Date(log.timestamp).toLocaleTimeString(
                                      [],
                                      {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                        second: "2-digit",
                                      }
                                    )}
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

                  {!me.role && (
                    <div className="mt-auto opacity-50">
                      <div className="text-[8px] font-black text-white/30 uppercase tracking-[0.3em] mb-4">
                        System Status
                      </div>
                      <div className="space-y-2">
                        <div className="h-0.5 bg-white/5 w-full" />
                        <div className="h-0.5 bg-white/5 w-2/3" />
                        <div className="h-0.5 bg-white/5 w-3/4" />
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            {!sidebarsOpen.right && (
              <button
                onClick={() =>
                  setSidebarsOpen((prev) => ({ ...prev, right: true }))
                }
                className="absolute right-4 top-1/2 -translate-y-1/2 z-60 p-4 bg-black/40 border border-white/10 rounded-2xl hover:bg-white/5 transition-all rotate-180"
                style={{ writingMode: "vertical-rl" }}
              >
                <span className="text-[10px] font-black uppercase tracking-widest">
                  Players
                </span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOP BAR WITH INSTRUCTION BUTTON */}
      <div className="absolute top-4 right-4 z-30">
        <button
          onClick={() => router.push("/instructions/infiltrator")}
          className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors flex items-center gap-2"
        >
          <span>📖</span>
          <span>How to Play</span>
        </button>
      </div>

      {/* LEFT SIDEBAR - ROLES & TASKS (COLLAPSIBLE) */}
      <AnimatePresence>
        {sidebarsOpen.left && (
          <motion.div
            initial={{ x: -256 }}
            animate={{ x: 0 }}
            exit={{ x: -256 }}
            className="w-64 bg-nexus-dark border-r border-white/10 p-4 flex flex-col gap-6 z-20 absolute left-0 top-0 h-full backdrop-blur-xl bg-nexus-dark/80"
          >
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
                            target.style.opacity || "1"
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
                                  "shadow-[0_0_15px_" + color + "]"
                                );

                                // Check if all are connected
                                const allDots = Array.from(
                                  btn.parentElement?.parentElement?.parentElement?.querySelectorAll(
                                    "button"
                                  ) || []
                                );
                                const allConnected = allDots.every(
                                  (b) => b.style.backgroundColor !== ""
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
                      )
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
                            2000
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
                {me.role === "CREW" &&
                  "Maintain ship systems. Identify anomalies and report them during meetings."}
              </div>

              <button
                onClick={() => setShowRoleCard(false)}
                className={`w-full py-5 rounded-[2rem] font-black uppercase tracking-widest transition-all ${
                  me.role === "INFILTRATOR" || me.role === "ASSASSIN"
                    ? "bg-red-500 hover:bg-red-600 text-white shadow-[0_0_40px_rgba(239,68,68,0.2)]"
                    : "bg-nexus-blue hover:bg-blue-600 text-white shadow-[0_0_40px_rgba(59,130,246,0.2)]"
                }`}
              >
                Accept Directive
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CONTEXTUAL ACTION BAR */}
      <div className="fixed bottom-10 right-10 z-60 flex flex-col items-end gap-6">
        {room.status === "PLAYING" && !me.isDead && (
          <div className="flex flex-col items-end gap-4">
            {/* Targeted Actions Sub-menu */}
            <AnimatePresence>
              {((me.role === "SEER" && room.subPhase === "TASKS") ||
                (me.role === "DOCTOR" && room.subPhase === "LIGHTS_OUT") ||
                ((me.role === "ASSASSIN" ||
                  me.role === "SHERIFF" ||
                  me.role === "INFILTRATOR") &&
                  room.subPhase === "LIGHTS_OUT")) && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="flex flex-col gap-2 p-4 bg-black/60 backdrop-blur-3xl border border-white/10 rounded-[2.5rem] mb-2"
                >
                  <div className="text-[8px] font-black uppercase tracking-[0.3em] text-white/30 mb-2 px-2">
                    Local Signals
                  </div>
                  {localPlayers.length > 0 ? (
                    localPlayers.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => onAction("USE_ABILITY", p.id)}
                        disabled={me.hasUsedAbilityThisPhase}
                        className="flex items-center gap-4 p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl transition-all group disabled:opacity-30 disabled:grayscale"
                      >
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-sm shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
                          style={{ backgroundColor: p.color }}
                        >
                          {p.avatarId}
                        </div>
                        <div className="flex flex-col items-start pr-4 w-full">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black uppercase tracking-tight text-white/80">
                              {p.username}
                            </span>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                setNoteTarget(p.id);
                                setShowNoteModal(true);
                              }}
                              className="text-[10px] bg-white/10 hover:bg-white/20 p-1.5 rounded-lg transition-colors cursor-pointer z-50"
                              title="Pass Note"
                            >
                              📨
                            </div>
                          </div>
                          <span className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">
                            {me.role === "INFILTRATOR"
                              ? "Eliminate"
                              : "Scan Unit"}
                          </span>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="text-[10px] font-bold text-white/20 px-8 py-4 italic">
                      No Crew nearby
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex gap-4">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  if (me.role === "INFILTRATOR" || me.role === "ASSASSIN") {
                    // Toggle kill menu or auto-target nearest?
                    // For now, let's just use the Local Signals panel which has the buttons.
                    // Or if we want a main kill button, we need a target.
                    // The Local Signals panel IS the main way to interact with specific players.
                  }
                }}
                className={`w-28 h-28 rounded-full flex flex-col items-center justify-center gap-1 border-4 shadow-2xl transition-all group ${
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

              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => onAction("CALL_MEETING")}
                className={`w-20 h-20 rounded-full border font-bold uppercase text-[9px] tracking-widest transition-all shadow-xl flex items-center justify-center text-center px-2 ${
                  room.subPhase === "TASKS" &&
                  room.players
                    .filter(
                      (p) =>
                        !["INFILTRATOR", "ASSASSIN"].includes(p.role) &&
                        !p.isDead
                    )
                    .every((p) => p.tasks.every((t) => t.completed))
                    ? "bg-orange-500/10 border-orange-500/40 text-orange-500 hover:bg-orange-500 hover:text-white cursor-pointer"
                    : "bg-gray-500/10 border-gray-500/20 text-gray-500 cursor-not-allowed opacity-50"
                }`}
              >
                Call Meeting
              </motion.button>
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
              {notification.isDropped ? "📢" : "📨"}
            </div>
            <div className="flex-1">
              <h4 className="text-xs font-black uppercase tracking-widest text-nexus-blue mb-1">
                {notification.isDropped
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
                onClick={() => setShowNoteModal(false)}
                className="absolute top-6 right-6 text-gray-500 hover:text-white"
              >
                ✕
              </button>

              <h3 className="text-xl font-black uppercase tracking-tighter mb-2">
                Pass Encrypted Note
              </h3>
              <p className="text-xs text-gray-500 mb-6">
                Target:{" "}
                <span className="text-nexus-blue">
                  {localPlayers.find((p) => p.id === noteTarget)?.username ||
                    "Unknown"}
                </span>
                <br />
                <span className="text-red-500/80">
                  Warning: High risk of interception in crowded rooms.
                </span>
              </p>

              <textarea
                value={noteMessage}
                onChange={(e) => setNoteMessage(e.target.value)}
                placeholder="Type your secret message..."
                className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-sm mb-6 min-h-[100px] focus:outline-none focus:border-nexus-blue/50"
                maxLength={100}
              />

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
                disabled={!noteMessage.trim()}
                className="w-full py-4 bg-nexus-blue text-black font-black uppercase tracking-widest rounded-xl hover:bg-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Transmit
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
