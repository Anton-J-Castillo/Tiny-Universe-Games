import Image from "next/image";
import Link from "next/link";

export default function Navbar() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/10 bg-nexus-dark/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2 transition-opacity hover:opacity-80"
        >
          <div className="relative h-8 w-8 overflow-hidden rounded-full ring-2 ring-nexus-cyan/50">
            <Image
              src="/cosmos-icon.png"
              alt="Tiny Universe Games Logo"
              fill
              className="object-cover"
            />
          </div>
          <span className="bg-linear-to-r from-accent to-primary bg-clip-text text-xl font-bold text-transparent">
            Tiny Universe Games
          </span>
        </Link>
        <div className="flex items-center gap-4">
          {/* Future nav items can go here */}
        </div>
      </div>
    </nav>
  );
}
