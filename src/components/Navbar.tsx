"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/components/auth/AuthContext";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";

export default function Navbar() {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const username = user?.user_metadata?.username || user?.email?.split("@")[0];
  const [isOpen, setIsOpen] = useState(false);

  // Hide navbar during active games
  if (pathname.includes("/games/infiltrator")) return null;

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 border-b-4 border-border bg-background shadow-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-3 transition-transform hover:scale-105"
            onClick={() => setIsOpen(false)}
          >
            <div className="relative h-10 w-10 overflow-hidden rounded-xl border-2 border-kid-blue shadow-sm">
              <Image
                src="/custom-icon.png"
                alt="Tiny Universe Games Logo"
                fill
                sizes="40px"
                className="object-cover"
              />
            </div>
            <span className="bg-linear-to-r from-kid-red via-kid-yellow to-kid-blue bg-clip-text text-2xl font-black text-transparent tracking-tight">
              Tiny Universe Games
            </span>
          </Link>

          {/* DESKTOP NAV */}
          <div className="hidden md:flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-end">
                  <span className="text-xs font-black text-muted-foreground uppercase">
                    Hi there,
                  </span>
                  <span className="text-sm font-black text-kid-blue uppercase tracking-tight">
                    {username}!
                  </span>
                </div>
                <button
                  onClick={() => signOut()}
                  className="rounded-xl bg-kid-red border-b-4 border-red-700 px-4 py-2 text-xs font-black text-white hover:translate-y-0.5 hover:border-b-2 transition-all"
                >
                  LOGOUT
                </button>
              </div>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm font-black text-muted-foreground hover:text-primary transition-colors uppercase"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="rounded-xl bg-kid-yellow border-b-4 border-yellow-600 px-5 py-2.5 text-sm font-black text-kid-blue shadow-lg transition-all hover:translate-y-0.5 hover:border-b-2 active:scale-95 uppercase"
                >
                  Join Now!
                </Link>
              </>
            )}
            <div className="pl-2 border-l border-white/10">
              <ThemeToggle />
            </div>
          </div>

          {/* MOBILE TOGGLE */}
          <button
            onClick={() => setIsOpen(true)}
            className="md:hidden p-2 text-foreground hover:bg-muted rounded-xl transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="4" x2="20" y1="12" y2="12" />
              <line x1="4" x2="20" y1="6" y2="6" />
              <line x1="4" x2="20" y1="18" y2="18" />
            </svg>
          </button>
        </div>
      </nav>

      {/* MOBILE MENU OVERLAY */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
            className="fixed inset-0 z-[60] bg-background md:hidden flex flex-col"
          >
            {/* MOBILE HEADER */}
            <div className="flex h-16 items-center justify-between px-4 border-b-4 border-border bg-background">
              <Link
                href="/"
                className="flex items-center gap-3"
                onClick={() => setIsOpen(false)}
              >
                <div className="relative h-10 w-10 overflow-hidden rounded-xl border-2 border-kid-blue shadow-sm">
                  <Image
                    src="/custom-icon.png"
                    alt="Tiny Universe Games Logo"
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                </div>
                <span className="bg-linear-to-r from-kid-red via-kid-yellow to-kid-blue bg-clip-text text-xl font-black text-transparent tracking-tight">
                  Tiny Universe
                </span>
              </Link>
              <button
                onClick={() => setIsOpen(false)}
                className="p-2 text-foreground hover:bg-muted rounded-xl transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            {/* MOBILE CONTENT */}
            <div className="flex-1 flex flex-col items-center justify-center gap-8 p-8">
              {user ? (
                <div className="flex flex-col items-center gap-8 w-full">
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className="w-24 h-24 bg-kid-blue rounded-full flex items-center justify-center text-4xl font-black text-white mb-4 border-4 border-blue-400">
                      {username?.[0]?.toUpperCase()}
                    </div>
                    <span className="text-sm font-black text-muted-foreground uppercase tracking-widest">
                      Logged in as
                    </span>
                    <span className="text-3xl font-black text-foreground uppercase tracking-tight">
                      {username}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      signOut();
                      setIsOpen(false);
                    }}
                    className="w-full max-w-xs rounded-2xl bg-kid-red border-b-8 border-red-700 px-8 py-6 text-xl font-black text-white hover:translate-y-1 hover:border-b-4 transition-all uppercase tracking-widest shadow-xl"
                  >
                    LOGOUT
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-6 w-full max-w-xs">
                  <Link
                    href="/login"
                    onClick={() => setIsOpen(false)}
                    className="w-full rounded-2xl bg-muted border-b-8 border-gray-300 px-8 py-6 text-xl font-black text-foreground text-center hover:translate-y-1 hover:border-b-4 transition-all uppercase tracking-widest shadow-lg"
                  >
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setIsOpen(false)}
                    className="w-full rounded-2xl bg-kid-yellow border-b-8 border-yellow-600 px-8 py-6 text-xl font-black text-kid-blue text-center hover:translate-y-1 hover:border-b-4 transition-all uppercase tracking-widest shadow-xl"
                  >
                    Join Now!
                  </Link>
                </div>
              )}

              <div className="mt-8 pt-8 border-t-2 border-border w-full flex justify-center">
                <ThemeToggle />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
