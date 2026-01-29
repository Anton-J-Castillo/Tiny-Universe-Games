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
    <nav className="fixed top-0 left-0 right-0 z-50 border-b-4 border-border bg-background shadow-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 transition-transform hover:scale-105"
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
        <div className="flex items-center gap-4">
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
      </div>
    </nav>
  );
}
