import Link from "next/link";
import Image from "next/image";
import { BookOpen } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface GameCardProps {
  title: string;
  description: string;
  href: string;
  gradient: string;
  image?: string;
  onlineCount?: number;
  isComingSoon?: boolean;
  instructionSlug?: string;
}

export default function GameCard({
  title,
  description,
  href,
  gradient,
  image,
  onlineCount,
  isComingSoon,
  instructionSlug,
}: GameCardProps) {
  return (
    <div
      className={`group block h-full relative ${
        isComingSoon ? "cursor-not-allowed" : ""
      }`}
    >
      <Card className="relative h-full overflow-hidden border-border/50 bg-card/50 backdrop-blur-sm transition-all duration-300 hover:border-primary/50 hover:bg-card hover:shadow-2xl hover:shadow-primary/20 hover:-translate-y-1 flex flex-col">
        {/* Main Link Overlay */}
        {!isComingSoon && (
          <Link
            href={href}
            className="absolute inset-0 z-10 focus:outline-none"
          >
            <span className="sr-only">Play {title}</span>
          </Link>
        )}

        {/* Live Indicator */}
        {typeof onlineCount === "number" && (
          <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-black text-white backdrop-blur-md border border-white/10 pointer-events-none">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500"></span>
            </span>
            {onlineCount} ONLINE
          </div>
        )}

        {/* Instruction Button */}
        {instructionSlug && (
          <Link
            href={`/instructions/${instructionSlug}`}
            className="absolute top-4 left-4 z-20 p-2 bg-black/60 backdrop-blur-md border border-white/10 rounded-full hover:bg-nexus-cyan/20 hover:border-nexus-cyan text-nexus-cyan transition-all duration-300 group/btn shadow-[0_0_15px_rgba(0,0,0,0.5)]"
            title="How to Play"
          >
            <BookOpen className="w-4 h-4" />
          </Link>
        )}

        {/* Decorative Gradient Background */}
        <div
          className={`absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-10 ${gradient}`}
        />

        {/* Game Image */}
        {image && (
          <div className="relative h-120 overflow-hidden bg-black/20">
            <Image
              src={image}
              alt={title}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-110"
              priority
            />
            <div className="absolute inset-0 bg-linear-to-t from-nexus-dark to-transparent opacity-60" />
            {isComingSoon && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/60 backdrop-blur-[2px]">
                <div className="mb-2 rounded-full bg-white/10 p-4 border border-white/20">
                  <svg
                    className="h-8 w-8 text-white"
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
                <span className="text-xl font-black tracking-tighter text-white uppercase italic">
                  Coming Soon
                </span>
              </div>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex flex-col flex-1 relative z-10 pointer-events-none">
          <CardHeader>
            <CardTitle className="text-2xl font-bold bg-linear-to-r from-white to-gray-400 bg-clip-text text-transparent group-hover:from-primary group-hover:to-accent transition-all duration-300">
              {title}
            </CardTitle>
          </CardHeader>

          <CardContent>
            <CardDescription className="text-base text-muted-foreground group-hover:text-foreground transition-colors duration-300">
              {description}
            </CardDescription>
          </CardContent>

          <CardFooter className="mt-auto pb-6">
            <div
              className={`flex items-center text-sm font-semibold transition-colors ${
                isComingSoon
                  ? "text-gray-500"
                  : "text-primary group-hover:text-accent"
              }`}
            >
              {isComingSoon ? "Locked" : "Play Now"}
              {!isComingSoon && (
                <svg
                  className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 8l4 4m0 0l-4 4m4-4H3"
                  />
                </svg>
              )}
            </div>
          </CardFooter>
        </div>

        <div className="absolute -right-12 -bottom-12 h-40 w-40 rounded-full bg-primary/20 blur-3xl transition-all duration-500 group-hover:bg-accent/20" />
      </Card>
    </div>
  );
}
