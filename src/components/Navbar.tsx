"use client";

import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthContext";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";

export default function Navbar() {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const username = user?.user_metadata?.username || user?.email?.split("@")[0];

  // Hide navbar during active games
  if (pathname.includes("/games/infiltrator")) return null;

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/10 bg-nexus-dark/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 transition-opacity hover:opacity-80"
        >
          <div className="relative h-8 w-8 overflow-hidden rounded-lg ring-2 ring-nexus-cyan/50">
            <Image
              src="/custom-icon.png"
              alt="Tiny Universe Games Logo"
              fill
              sizes="32px"
              className="object-cover"
            />
          </div>
          <span className="bg-linear-to-r from-accent to-primary bg-clip-text text-xl font-bold text-transparent">
            Tiny Universe Games
          </span>
        </Link>
        <div className="flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-end">
                <span className="text-xs font-medium text-gray-400">
                  Welcome,
                </span>
                <span className="text-sm font-bold text-nexus-cyan uppercase tracking-wider">
                  {username}
                </span>
              </div>
              <button
                onClick={() => signOut()}
                className="rounded-lg bg-white/5 border border-white/10 px-4 py-2 text-xs font-bold hover:bg-white/10 hover:text-red-400 transition-all hover:border-red-500/50"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-bold text-gray-400 hover:text-white transition-colors"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-linear-to-r from-nexus-cyan to-nexus-blue px-4 py-2 text-sm font-bold text-white shadow-lg shadow-nexus-cyan/20 transition-all hover:scale-105 active:scale-95"
              >
                Sign Up
              </Link>
            </>
          )}
          <div className="pl-2 border-l border-white/10">
            <ThemeToggle />
          </div>
        </div>
      </div>
    </nav>
  );
}
