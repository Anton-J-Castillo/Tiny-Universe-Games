"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ReconnectModalProps {
  isOpen: boolean;
  roomCode: string;
  gameName: string;
  onConfirm: () => void;
  onDecline: () => void;
}

export default function ReconnectModal({
  isOpen,
  roomCode,
  gameName,
  onConfirm,
  onDecline,
}: ReconnectModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-2000 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="w-full max-w-md bg-card border-4 border-border rounded-[2.5rem] p-10 text-center space-y-8 shadow-xl relative overflow-hidden"
          >
            {/* Animated Background Element */}
            <div className="absolute -top-24 -right-24 h-48 w-48 bg-nexus-cyan/10 blur-[80px] rounded-full" />

            <div className="relative z-10">
              <div className="text-5xl mb-6 inline-block bg-muted p-6 rounded-3xl border border-border animate-pulse">
                🔄
              </div>
              <h2 className="text-4xl font-black uppercase tracking-tight text-foreground italic leading-tight">
                Resume <br />
                <span className="text-kid-blue">{gameName}?</span>
              </h2>
              <p className="text-muted-foreground mt-4 text-sm font-medium leading-relaxed">
                We found your active session at room{" "}
                <strong className="text-kid-blue font-black">{roomCode}</strong>
                . Ready to jump back in?
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 relative z-10">
              <button
                onClick={onDecline}
                className="px-6 py-4 rounded-2xl bg-muted hover:bg-muted/80 text-muted-foreground font-black uppercase tracking-widest transition-all text-xs border-2 border-border active:scale-95"
              >
                No, thanks
              </button>
              <button
                onClick={onConfirm}
                className="px-6 py-4 rounded-2xl bg-kid-blue text-black font-black uppercase tracking-widest transition-all shadow-xl hover:scale-105 active:scale-95 group flex items-center justify-center gap-2"
              >
                Reconnect
                <span className="group-hover:translate-x-1 transition-transform">
                  →
                </span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
