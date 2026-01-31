"use client";

interface Props {
  speed: number;
  position: number;
  totalPlayers: number;
  lap: number;
  totalLaps: number;
}

export default function Speedometer({
  speed,
  position,
  totalPlayers,
  lap,
  totalLaps,
}: Props) {
  const maxSpeed = 200;
  const percentage = Math.min((speed / maxSpeed) * 100, 100);
  const rotation = (percentage / 100) * 180 - 90;

  return (
    <div className="fixed bottom-6 left-6 z-50">
      <div className="bg-card/95 backdrop-blur-sm border-2 border-border rounded-2xl p-4 shadow-2xl">
        {/* Speedometer Gauge */}
        <div className="relative w-32 h-32 mb-2">
          {/* Background Circle */}
          <svg className="w-full h-full" viewBox="0 0 100 100">
            {/* Outer ring */}
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              className="stroke-muted"
              strokeWidth="8"
            />
            {/* Speed arc */}
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="url(#speedGradient)"
              strokeWidth="8"
              strokeDasharray={`${(percentage / 100) * 283} 283`}
              strokeLinecap="round"
              transform="rotate(-90 50 50)"
              className="transition-all duration-300"
            />
            <defs>
              <linearGradient
                id="speedGradient"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="50%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
            </defs>
          </svg>

          {/* Speed Needle */}
          <div
            className="absolute top-1/2 left-1/2 w-1 h-12 bg-foreground origin-bottom transition-transform duration-300"
            style={{
              transform: `translate(-50%, -100%) rotate(${rotation}deg)`,
            }}
          >
            <div className="w-3 h-3 bg-foreground rounded-full absolute -top-1 left-1/2 -translate-x-1/2" />
          </div>

          {/* Center Circle */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-card rounded-full border-2 border-foreground flex items-center justify-center">
            <div className="text-xs font-black text-foreground">
              {Math.round(speed)}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="space-y-1 text-center">
          <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
            MPH
          </div>
          <div className="flex items-center justify-between gap-4 text-sm">
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40">
                Position
              </div>
              <div className="font-bold text-lg text-foreground italic">
                {position}/{totalPlayers}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40">
                Lap
              </div>
              <div className="font-bold text-lg text-foreground italic">
                {lap}/{totalLaps}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
