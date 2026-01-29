"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel?: () => void;
  danger?: boolean;
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText,
  cancelText = "Cancel",
  onConfirm,
  onCancel,
  danger = false,
}: ConfirmModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-2000 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="w-full max-w-sm bg-card border-4 border-border rounded-[2rem] p-8 text-center space-y-6 shadow-xl relative overflow-hidden"
          >
            <div className="relative z-10">
              <div
                className={`text-3xl mb-4 inline-block p-4 rounded-2xl border ${
                  danger
                    ? "bg-kid-red/10 border-kid-red/20 text-kid-red"
                    : "bg-muted border-border text-foreground"
                }`}
              >
                {danger ? "⚠️" : "❔"}
              </div>
              <h2 className="text-2xl font-black uppercase tracking-tight text-foreground italic">
                {title}
              </h2>
              <p className="text-muted-foreground mt-2 text-sm font-medium leading-relaxed">
                {message}
              </p>
            </div>

            <div
              className={`${
                onCancel ? "grid grid-cols-2" : "flex justify-center"
              } gap-3 pt-2 relative z-10`}
            >
              {onCancel && (
                <button
                  onClick={onCancel}
                  className="px-6 py-3 rounded-xl bg-muted hover:bg-muted/80 text-muted-foreground font-black uppercase tracking-widest transition-all text-[10px] border-2 border-border active:scale-95"
                >
                  {cancelText}
                </button>
              )}
              <button
                onClick={onConfirm}
                className={`px-6 py-3 rounded-xl font-black uppercase tracking-widest transition-all shadow-lg text-[10px] active:scale-95 ${
                  onCancel ? "w-full" : "w-1/2"
                } ${
                  danger
                    ? "bg-kid-red hover:scale-105 text-white shadow-xl"
                    : "bg-kid-blue hover:scale-105 text-black shadow-xl"
                }`}
              >
                {confirmText}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
