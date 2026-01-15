"use client";

import { Car } from "./CarModels";
import Image from "next/image";

interface Racer {
  id: string;
  name: string;
  car: Car;
  position: number;
  lap: number;
  speed: number;
}

interface Props {
  racers: Racer[];
  totalLaps: number;
  playerId: string;
}

export default function RaceTrack({ racers, totalLaps, playerId }: Props) {
  const trackLength = 1000;
  const laneHeight = 60;

  return (
    <div className="relative w-full h-[320px] bg-neutral-900 rounded-2xl overflow-hidden border-2 border-neutral-800">
      {/* Track Background */}
      <div className="absolute inset-0 bg-linear-to-b from-neutral-800 to-neutral-900">
        {/* Track Lines */}
        {racers.map((_, index) => (
          <div
            key={index}
            className="absolute left-0 right-0 border-b border-neutral-700"
            style={{ top: `${(index + 1) * laneHeight}px` }}
          />
        ))}

        {/* Start/Finish Line */}
        <div className="absolute left-0 top-0 bottom-0 w-2 bg-white" />
        <div className="absolute left-0 top-0 bottom-0 w-8 bg-linear-to-r from-white/20 to-transparent" />

        {/* Lap Markers */}
        {[...Array(totalLaps)].map((_, lapIndex) => (
          <div
            key={lapIndex}
            className="absolute top-0 bottom-0 w-1 bg-yellow-500/30"
            style={{ left: `${((lapIndex + 1) / totalLaps) * 100}%` }}
          />
        ))}
      </div>

      {/* Racers */}
      {racers.map((racer, index) => {
        const progress = (racer.lap + racer.position / trackLength) / totalLaps;
        const leftPosition = Math.min(progress * 100, 98);
        const isPlayer = racer.id === playerId;

        return (
          <div
            key={racer.id}
            className="absolute transition-all duration-500 ease-linear"
            style={{
              top: `${index * laneHeight + 10}px`,
              left: `${leftPosition}%`,
            }}
          >
            {/* Car */}
            <div className={`relative ${isPlayer ? "scale-110" : ""}`}>
              <div
                className={`w-14 h-14 rounded-lg bg-linear-to-r ${
                  racer.car.color
                } flex items-center justify-center shadow-lg ${
                  isPlayer ? "ring-4 ring-white" : ""
                }`}
              >
                <Image
                  src={racer.car.image}
                  alt={racer.car.name}
                  width={56}
                  height={56}
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Name Tag */}
              <div
                className={`absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-bold px-2 py-1 rounded ${
                  isPlayer
                    ? "bg-yellow-500 text-black"
                    : "bg-neutral-800 text-white"
                }`}
              >
                {racer.name}
              </div>

              {/* Speed Indicator */}
              <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs text-gray-400">
                {Math.round(racer.speed)} MPH
              </div>
            </div>
          </div>
        );
      })}

      {/* Position Labels */}
      <div className="absolute right-4 top-4 bg-neutral-800/90 backdrop-blur-sm rounded-lg p-3 space-y-1">
        <div className="text-xs font-bold text-gray-400 mb-2">STANDINGS</div>
        {[...racers]
          .sort((a, b) => {
            const aProgress = a.lap + a.position / trackLength;
            const bProgress = b.lap + b.position / trackLength;
            return bProgress - aProgress;
          })
          .map((racer, index) => {
            const isPlayer = racer.id === playerId;
            return (
              <div
                key={racer.id}
                className={`flex items-center gap-2 text-sm ${
                  isPlayer ? "font-bold text-yellow-400" : "text-gray-300"
                }`}
              >
                <span className="w-4">{index + 1}.</span>
                <span className="truncate max-w-[100px]">{racer.name}</span>
              </div>
            );
          })}
      </div>
    </div>
  );
}
