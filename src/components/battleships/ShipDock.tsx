"use client";

import { ShipType } from "@/lib/battleships/logic";
import { motion } from "framer-motion";

interface ShipDockProps {
  unplacedShips: { type: ShipType; length: number; width: number }[];
  onDragStart: (shipType: ShipType, length: number, width: number) => void;
}

const SHIP_COLORS: Record<ShipType, string> = {
  carrier: "bg-red-500",
  battleship: "bg-orange-500",
  destroyer: "bg-yellow-500",
  submarine: "bg-green-500",
  patrolBoat: "bg-blue-500",
};

const SHIP_NAMES: Record<ShipType, string> = {
  carrier: "Carrier",
  battleship: "Battleship",
  destroyer: "Destroyer",
  submarine: "Submarine",
  patrolBoat: "Patrol Boat",
};

export function ShipDock({ unplacedShips, onDragStart }: ShipDockProps) {
  return (
    <div className="flex flex-col gap-4 p-6 bg-nexus-dark/80 rounded-3xl border border-white/10 shadow-2xl">
      <h3 className="text-xl font-black text-white uppercase tracking-wider italic">
        Fleet Dock
      </h3>
      <p className="text-xs text-gray-400 font-medium -mt-2">
        Drag ships to deploy them
      </p>

      <div className="flex flex-col gap-3">
        {unplacedShips.length === 0 ? (
          <div className="text-center py-8 text-gray-500 text-sm font-bold italic">
            All ships deployed! ⚓
          </div>
        ) : (
          unplacedShips.map((ship, idx) => (
            <motion.div
              key={`${ship.type}-${idx}`}
              draggable
              onDragStart={() =>
                onDragStart(ship.type, ship.length, ship.width)
              }
              className="cursor-grab active:cursor-grabbing"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <div className="bg-white/5 hover:bg-white/10 transition-colors rounded-xl p-4 border border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-black text-white uppercase tracking-wide">
                    {SHIP_NAMES[ship.type]}
                  </span>
                  <span className="text-xs text-gray-400 font-bold">
                    {ship.length}x{ship.width}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  {Array.from({ length: ship.width }).map((_, w) => (
                    <div key={w} className="flex gap-1">
                      {Array.from({ length: ship.length }).map((_, l) => (
                        <div
                          key={l}
                          className={`h-6 w-6 rounded ${
                            SHIP_COLORS[ship.type]
                          } border-2 border-white/20`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {unplacedShips.length > 0 && (
        <div className="text-xs text-gray-500 font-medium text-center mt-2">
          {unplacedShips.length} ship{unplacedShips.length !== 1 ? "s" : ""}{" "}
          remaining
        </div>
      )}
    </div>
  );
}
