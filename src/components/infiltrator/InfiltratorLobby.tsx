"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { InfiltratorRoom, InfiltratorPlayer, InfiltratorRole } from "./types";

interface InfiltratorLobbyProps {
  mode: "HOME" | "LOBBY";
  onCreate?: (name: string, isPrivate: boolean, password: string) => void;
  onJoin?: (code: string, password?: string) => void;
  onStart?: () => void;
  onLeave?: () => void;
  onSettings?: (settings: {
    forcedRoles: Record<string, InfiltratorRole>;
  }) => void;
  onReady?: (isReady: boolean) => void;
  room?: InfiltratorRoom;
  me?: InfiltratorPlayer;
  username?: string;
  availableRooms?: InfiltratorRoom[];
}

export default function InfiltratorLobby({
  mode,
  onCreate,
  onJoin,
  onStart,
  onLeave,
  onSettings,
  onReady,
  room,
  me,
  username,
  availableRooms = [],
}: InfiltratorLobbyProps) {
  const [joinCode, setJoinCode] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [roomPassword, setRoomPassword] = useState("");

  const [isPrivate, setIsPrivate] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [forcedRoles, setForcedRoles] = useState<
    Record<string, import("./types").InfiltratorRole>
  >({});

  // Set default room name when modal opens
  React.useEffect(() => {
    if (showCreateModal && !roomName) {
      setRoomName(`${username || "Guest"}'s Ship`);
    }
  }, [showCreateModal, roomName, username]);

  if (mode === "HOME") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="flex flex-col items-center justify-center min-h-[80vh] gap-12 p-4"
      >
        <div className="text-center space-y-4">
          <h1 className="text-4xl md:text-7xl font-black italic tracking-tighter text-white uppercase drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]">
            INFILTRATOR
          </h1>
          <p className="text-gray-400 font-bold tracking-[0.3em] uppercase text-sm">
            Trust No One. Survive the Void.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-8 w-full max-w-4xl">
          {/* CREATE */}
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex-1 group relative p-8 bg-white/5 border border-white/10 rounded-[2rem] hover:bg-white/10 hover:border-nexus-blue/50 transition-all text-left overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-br from-nexus-blue/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">
              <div className="text-3xl font-black italic text-nexus-blue mb-2">
                CREATE SHIP
              </div>
              <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                Host a new mission
              </div>
            </div>
            <div className="absolute top-4 right-4 text-4xl opacity-20 group-hover:scale-110 transition-transform">
              🚀
            </div>
          </button>

          {/* JOIN BY CODE */}
          <div className="flex-1 group relative p-8 bg-white/5 border border-white/10 rounded-[2rem] hover:bg-white/10 transition-all text-left">
            <div className="text-3xl font-black italic text-green-500 mb-6">
              JOIN CREW
            </div>
            <div className="space-y-4">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ENTER CODE"
                maxLength={5}
                className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-center font-black tracking-[0.2em] text-white placeholder:text-white/20 focus:outline-hidden focus:border-green-500/50 transition-colors uppercase"
              />
              <button
                onClick={() => onJoin?.(joinCode)}
                disabled={joinCode.length < 5}
                className="w-full py-3 bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl font-black uppercase tracking-widest text-xs transition-colors"
              >
                Connect
              </button>
            </div>
          </div>
        </div>

        {/* DISCOVER ROOMS */}
        <div className="w-full max-w-4xl">
          <h2 className="text-2xl font-black italic text-white uppercase mb-6">
            Discover Ships
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
            {availableRooms
              .filter((r) => !r.isPrivate)
              .map((r) => (
                <button
                  key={r.code}
                  onClick={() => onJoin?.(r.code)}
                  className="p-6 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/10 hover:border-nexus-blue/50 transition-all text-left group"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="text-xl font-black text-white">
                      {r.name}
                    </div>
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                      {r.playerCount}/8
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 uppercase tracking-widest">
                    Host:{" "}
                    {r.players?.find((p) => p.id === r.hostId)?.username ||
                      r.hostName ||
                      "Unknown"}{" "}
                    • Code: {r.code}
                  </div>
                </button>
              ))}
            {availableRooms.filter((r) => !r.isPrivate).length === 0 && (
              <div className="col-span-2 p-12 text-center text-gray-600 font-bold uppercase tracking-widest text-xs">
                No public ships available
              </div>
            )}
          </div>
        </div>

        <div className="text-xs font-bold text-gray-600 uppercase tracking-widest">
          Playing as <span className="text-white">{username}</span>
        </div>

        {/* CREATE MODAL */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-nexus-dark border border-white/10 p-8 rounded-[3rem] max-w-md w-full space-y-6"
            >
              <h2 className="text-3xl font-black italic text-white uppercase">
                Create Ship
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 block">
                    Ship Name
                  </label>
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-hidden focus:border-nexus-blue/50 transition-colors"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    className="w-5 h-5 rounded bg-black/30 border border-white/10"
                  />
                  <label className="text-sm font-bold text-white uppercase tracking-widest">
                    Private (Requires Password)
                  </label>
                </div>

                {isPrivate && (
                  <div>
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 block">
                      Password
                    </label>
                    <input
                      type="password"
                      value={roomPassword}
                      onChange={(e) => setRoomPassword(e.target.value)}
                      className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-hidden focus:border-nexus-blue/50 transition-colors"
                    />
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-3 bg-white/5 border border-white/10 rounded-xl font-black uppercase tracking-widest text-xs text-white hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    onCreate?.(roomName, isPrivate, roomPassword);
                    setShowCreateModal(false);
                  }}
                  className="flex-1 py-3 bg-nexus-blue rounded-xl font-black uppercase tracking-widest text-xs text-white hover:bg-nexus-blue/80 transition-colors"
                >
                  Create
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </motion.div>
    );
  }

  // WAITING LOBBY
  return (
    <motion.div
      key="lobby-wait"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex flex-col items-center min-h-screen pt-20 px-4 gap-8"
    >
      <div className="w-full max-w-4xl flex items-center justify-between">
        <button
          onClick={onLeave}
          className="text-gray-500 hover:text-white text-xs font-black uppercase tracking-widest transition-colors"
        >
          ← Abandon Ship
        </button>
        <div className="flex flex-col items-end">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-widest">
            Mission Code
          </div>
          <div className="text-4xl font-black text-white tracking-[0.2em]">
            {room?.code}
          </div>
        </div>
      </div>

      <div className="w-full max-w-4xl bg-white/5 border border-white/10 rounded-[3rem] p-12 min-h-[50vh]">
        <div className="flex justify-between items-center mb-12">
          <h2 className="text-2xl font-black italic text-white uppercase">
            Crew Manifest{" "}
            <span className="text-nexus-blue">({room?.players.length})</span>
          </h2>
          {me?.isHost ? (
            <div className="flex gap-4">
              <button
                onClick={() => setShowSettingsModal(true)}
                className="px-6 py-4 bg-white/10 hover:bg-white/20 text-white font-black uppercase tracking-widest rounded-2xl transition-all"
              >
                ⚙️ Settings
              </button>
              <button
                onClick={onStart}
                disabled={(room?.players.length || 0) < 2}
                className="px-8 py-4 bg-nexus-blue hover:bg-nexus-blue/80 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black uppercase tracking-widest rounded-full shadow-[0_0_20px_rgba(59,130,246,0.5)] hover:scale-105 transition-all"
              >
                Start Mission
              </button>
            </div>
          ) : (
            <button
              onClick={() =>
                onReady?.(!room?.readyPlayers.includes(me?.id || ""))
              }
              className={`px-8 py-4 font-black uppercase tracking-widest rounded-full transition-all ${
                room?.readyPlayers.includes(me?.id || "")
                  ? "bg-green-500 text-white shadow-[0_0_20px_rgba(34,197,94,0.5)]"
                  : "bg-white/10 text-gray-400 hover:bg-white/20"
              }`}
            >
              {room?.readyPlayers.includes(me?.id || "")
                ? "✓ READY"
                : "SIGNAL READY"}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {room?.players.map((player) => (
            <div
              key={player.id}
              className="group relative flex flex-col items-center gap-4 p-6 bg-white/5 rounded-3xl border border-white/5 hover:border-white/20 transition-all"
            >
              {player.isHost && (
                <div className="absolute top-4 right-4 text-yellow-500 text-xs font-black uppercase tracking-widest border border-yellow-500/20 px-2 py-1 rounded-full bg-yellow-500/10">
                  HOST
                </div>
              )}
              <div
                className={`w-24 h-24 rounded-full border-4 flex items-center justify-center text-4xl shadow-xl transition-all ${
                  room?.readyPlayers.includes(player.id)
                    ? "shadow-green-500/50 scale-105"
                    : ""
                }`}
                style={{
                  borderColor: room?.readyPlayers.includes(player.id)
                    ? "#22c55e"
                    : player.color,
                  backgroundColor: room?.readyPlayers.includes(player.id)
                    ? "#22c55e20"
                    : `${player.color}20`,
                }}
              >
                {player.avatarId <= 4 ? "👨‍🚀" : "👩‍🚀"}
                {room?.readyPlayers.includes(player.id) && (
                  <div className="absolute -bottom-2 -right-2 bg-green-500 text-white w-8 h-8 rounded-full flex items-center justify-center text-sm border-4 border-nexus-dark">
                    ✓
                  </div>
                )}
              </div>
              <div className="text-center">
                <div className="font-bold text-white uppercase tracking-wider">
                  {player.username}
                </div>
                {player.id === me?.id && (
                  <div className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1">
                    (YOU)
                  </div>
                )}
              </div>
            </div>
          ))}

          {Array.from({
            length: Math.max(0, 8 - (room?.players.length || 0)),
          }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="flex flex-col items-center justify-center gap-4 p-6 bg-black/20 rounded-3xl border border-white/5 text-white/5 h-48 border-dashed"
            >
              <div className="text-4xl">?</div>
              <div className="text-[10px] font-bold uppercase tracking-widest">
                Empty Slot
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SETTINGS MODAL */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl p-6">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-nexus-dark border border-white/10 p-8 rounded-[3rem] max-w-2xl w-full space-y-6 max-h-[80vh] overflow-y-auto"
          >
            <h2 className="text-3xl font-black italic text-white uppercase mb-4">
              Mission Settings
            </h2>

            <div className="space-y-4">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                Debug Roles (Force Assignment)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {room?.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between bg-white/5 p-4 rounded-xl"
                  >
                    <span className="font-bold text-white">{p.username}</span>
                    <select
                      value={forcedRoles[p.id] || ""}
                      onChange={(e) => {
                        const val = e.target.value as
                          | import("./types").InfiltratorRole
                          | "";
                        setForcedRoles((prev) => {
                          const next = { ...prev };
                          if (!val) delete next[p.id];
                          else next[p.id] = val;
                          return next;
                        });
                      }}
                      className="bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs font-bold text-white focus:outline-hidden"
                    >
                      <option value="">Auto (Random)</option>
                      <option value="INFILTRATOR">Infiltrator</option>
                      <option value="ASSASSIN">Assassin</option>
                      <option value="CREW">Crew</option>
                      <option value="SEER">Seer</option>
                      <option value="DOCTOR">Doctor</option>
                      <option value="SHERIFF">Sheriff</option>
                      <option value="DETECTIVE">Detective</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-4 pt-4">
              <button
                onClick={() => setShowSettingsModal(false)}
                className="flex-1 py-3 bg-white/5 border border-white/10 rounded-xl font-black uppercase tracking-widest text-xs text-white hover:bg-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onSettings?.({ forcedRoles });
                  setShowSettingsModal(false);
                }}
                className="flex-1 py-3 bg-nexus-blue rounded-xl font-black uppercase tracking-widest text-xs text-white hover:bg-nexus-blue/80 transition-colors"
              >
                Save Configuration
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
