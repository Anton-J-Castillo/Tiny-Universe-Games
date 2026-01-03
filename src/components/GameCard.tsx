import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
// import { Button } from "@/components/ui/button"; // Optional: if utilizing button styles

interface GameCardProps {
  title: string;
  description: string;
  href: string;
  gradient: string;
}

export default function GameCard({
  title,
  description,
  href,
  gradient,
}: GameCardProps) {
  return (
    <Link href={href} className="group block h-full">
      <Card className="relative h-full overflow-hidden border-border/50 bg-card/50 backdrop-blur-sm transition-all duration-300 hover:border-primary/50 hover:bg-card hover:shadow-2xl hover:shadow-primary/20 hover:-translate-y-1">
        {/* Decorative Gradient Background */}
        <div
          className={`absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-10 ${gradient}`}
        />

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

        <CardFooter className="mt-auto">
          <div className="flex items-center text-sm font-semibold text-primary transition-colors group-hover:text-accent">
            Play Now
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
          </div>
        </CardFooter>

        {/* Decorative Glow Orb */}
        <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-primary/20 blur-3xl transition-all duration-500 group-hover:bg-accent/20" />
      </Card>
    </Link>
  );
}
