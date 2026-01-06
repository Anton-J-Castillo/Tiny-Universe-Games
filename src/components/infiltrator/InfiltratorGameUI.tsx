"use client";

import React from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { InfiltratorPlayer, InfiltratorRoom } from "./types";

interface InfiltratorGameUIProps {
  room: InfiltratorRoom;
  me: InfiltratorPlayer;
  onAction: (action: string, payload?: unknown) => void;
}

export default function InfiltratorGameUI({
  room, // eslint-disable-line @typescript-eslint/no-unused-vars
  me,
  onAction, // eslint-disable-line @typescript-eslint/no-unused-vars
}: InfiltratorGameUIProps) {
  const router = useRouter();

  return (
    <div className="flex h-screen w-full bg-black overflow-hidden relative">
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

      {/* LEFT SIDEBAR - ROLES & TASKS */}
      <motion.div
        initial={{ x: -300 }}
        animate={{ x: 0 }}
        className="w-64 bg-nexus-dark border-r border-white/10 p-4 flex flex-col gap-6 z-20"
      >
        {/* ROLE CARD */}
        <div className="p-4 rounded-xl bg-white/5 border border-white/10">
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

        {/* TASK LIST */}
        <div className="flex-1 overflow-y-auto">
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">
            Mission Objectives
          </h3>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 p-3 rounded-lg bg-black/20 border border-white/5"
              >
                <div className="w-4 h-4 rounded-full border border-white/20" />
                <div className="text-xs font-medium text-gray-300">
                  Calibrate Oxygen filters
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* MAIN GAME AREA - MAP */}
      <div className="flex-1 relative bg-[#0a0a0a] flex items-center justify-center p-8">
        {/* MAP PLACEHOLDER */}
        <div className="w-full max-w-4xl aspect-video bg-[#151515] rounded-3xl border border-white/5 relative overflow-hidden shadow-2xl">
          <div className="absolute inset-0 grid grid-cols-6 grid-rows-4 gap-2 p-4">
            {/* ROOM NODES */}
            {[
              { name: "Bridge", r: "row-start-1 col-start-3 col-span-2" },
              { name: "Engine", r: "row-start-4 col-start-3 col-span-2" },
              { name: "Medbay", r: "row-start-2 col-start-1 col-span-2" },
              { name: "Cafeteria", r: "row-start-2 col-start-5 col-span-2" },
              { name: "Electrical", r: "row-start-3 col-start-1 col-span-2" },
              { name: "Storage", r: "row-start-3 col-start-5 col-span-2" },
              {
                name: "Main Hall",
                r: "row-start-2 row-span-2 col-start-3 col-span-2",
              },
            ].map((room) => (
              <button
                key={room.name}
                className={`${room.r} bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 hover:border-nexus-blue/50 transition-all flex items-center justify-center group`}
              >
                <span className="text-xs font-black uppercase tracking-widest text-white/30 group-hover:text-white transition-colors">
                  {room.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* BOTTOM ACTION BAR */}
      <div className="absolute bottom-8 right-8 flex gap-4 z-30">
        <button className="w-20 h-20 rounded-full bg-red-500/10 border-2 border-red-500 text-red-500 font-bold uppercase text-[10px] tracking-widest hover:bg-red-500 hover:text-white transition-all">
          Report
        </button>
        {me.role === "INFILTRATOR" && (
          <button className="w-24 h-24 rounded-full bg-white/10 border-2 border-white/20 text-white font-bold uppercase text-[10px] tracking-widest hover:border-white hover:bg-white/20 transition-all">
            Kill
          </button>
        )}
        <button className="w-24 h-24 rounded-full bg-nexus-blue/10 border-2 border-nexus-blue text-nexus-blue font-bold uppercase text-[10px] tracking-widest hover:bg-nexus-blue hover:text-white transition-all">
          Use
        </button>
      </div>
    </div>
  );
}
