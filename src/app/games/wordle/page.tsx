"use client";

import WordleGame from "@/components/wordle/WordleGame";
import { useAuth } from "@/components/auth/AuthContext";
import Link from "next/link";
import { motion } from "framer-motion";

export default function WordlePage() {
  const { user, loading } = useAuth();

  if (loading) return null;

  if (!user) {
    return (
      <div className="flex h-[calc(100vh-64px)] items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full text-center space-y-6 bg-card p-12 rounded-3xl border-4 border-border shadow-xl"
        >
          <div className="mx-auto h-20 w-20 rounded-full bg-nexus-cyan/20 flex items-center justify-center text-nexus-cyan mb-6">
            <svg
              className="w-10 h-10"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>
          <h1 className="text-3xl font-black text-foreground">
            Login Required
          </h1>
          <p className="text-muted-foreground">
            Wordle is a competitive daily game with a global leaderboard. Please
            sign in to play and track your score.
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/login"
              className="w-full py-3 bg-linear-to-r from-nexus-cyan to-nexus-blue text-white font-bold rounded-xl hover:scale-[1.02] transition-transform"
            >
              Sign In
            </Link>
            <Link
              href="/"
              className="w-full py-3 text-muted-foreground font-bold hover:text-foreground transition-colors"
            >
              Back to Games
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <WordleGame />
    </div>
  );
}
