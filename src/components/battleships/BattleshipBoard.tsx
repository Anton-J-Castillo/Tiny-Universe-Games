"use client";

import { Ship, GRID_SIZE, ShipType } from "@/lib/battleships/logic";
import { motion } from "framer-motion";
import { useState } from "react";

interface BattleshipBoardProps {
  ships: Ship[];
  hits: { r: number; c: number }[];
  misses: { r: number; c: number }[];
  onCellClick?: (r: number, c: number) => void;
  showShips?: boolean;
  disabled?: boolean;
  // Drag and drop props
  isPlacementMode?: boolean;
  onShipDrop?: (
    r: number,
    c: number,
    shipType: ShipType,
    length: number,
    width: number,
    horizontal: boolean
  ) => boolean;
  draggedShip?: { type: ShipType; length: number; width: number } | null;
  isHorizontal?: boolean;
}

export function BattleshipBoard({
  ships,
  hits,
  misses,
  onCellClick,
  showShips = true,
  disabled = false,
  isPlacementMode = false,
  onShipDrop,
  draggedShip,
  isHorizontal = true,
}: BattleshipBoardProps) {
  const [hoverCell, setHoverCell] = useState<{ r: number; c: number } | null>(
    null
  );

  const isHit = (r: number, c: number) =>
    hits.some((h) => h.r === r && h.c === c);
  const isMiss = (r: number, c: number) =>
    misses.some((m) => m.r === r && m.c === c);
  const getShipInCell = (r: number, c: number) =>
    ships.find((s) => s.positions.some((p) => p.r === r && p.c === c));

  const isValidPlacement = (
    r: number,
    c: number,
    length: number,
    width: number,
    horizontal: boolean
  ): boolean => {
    if (!draggedShip) return false;

    for (let w = 0; w < width; w++) {
      for (let l = 0; l < length; l++) {
        const row = horizontal ? r + w : r + l;
        const col = horizontal ? c + l : c + w;

        // Check bounds
        if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE)
          return false;

        // Check overlap
        if (
          ships.some((s) => s.positions.some((p) => p.r === row && p.c === col))
        )
          return false;
      }
    }
    return true;
  };

  const getPreviewCells = (
    r: number,
    c: number
  ): { r: number; c: number }[] => {
    if (!draggedShip) return [];
    const cells: { r: number; c: number }[] = [];
    for (let w = 0; w < draggedShip.width; w++) {
      for (let l = 0; l < draggedShip.length; l++) {
        cells.push({
          r: isHorizontal ? r + w : r + l,
          c: isHorizontal ? c + l : c + w,
        });
      }
    }
    return cells;
  };

  const isPreviewCell = (r: number, c: number): boolean => {
    if (!hoverCell || !draggedShip) return false;
    const previewCells = getPreviewCells(hoverCell.r, hoverCell.c);
    return previewCells.some((cell) => cell.r === r && cell.c === c);
  };

  const handleDragOver = (e: React.DragEvent, r: number, c: number) => {
    e.preventDefault();
    setHoverCell({ r, c });
  };

  const handleDrop = (e: React.DragEvent, r: number, c: number) => {
    e.preventDefault();
    setHoverCell(null);
    if (draggedShip && onShipDrop) {
      onShipDrop(
        r,
        c,
        draggedShip.type,
        draggedShip.length,
        draggedShip.width,
        isHorizontal
      );
    }
  };

  const handleDragLeave = () => {
    setHoverCell(null);
  };

  return (
    <div className="grid grid-cols-10 gap-2 bg-white/5 p-4 rounded-3xl border border-white/10 aspect-square w-full max-w-[750px] shadow-2xl backdrop-blur-sm">
      {Array.from({ length: GRID_SIZE }).map((_, r) =>
        Array.from({ length: GRID_SIZE }).map((_, c) => {
          const ship = getShipInCell(r, c);
          const hit = isHit(r, c);
          const miss = isMiss(r, c);
          const isPreview = isPreviewCell(r, c);
          const isValid =
            hoverCell && draggedShip
              ? isValidPlacement(
                  hoverCell.r,
                  hoverCell.c,
                  draggedShip.length,
                  draggedShip.width,
                  isHorizontal
                )
              : false;

          return (
            <motion.div
              key={`${r}-${c}`}
              whileHover={
                !disabled && !hit && !miss
                  ? { scale: 1.1, backgroundColor: "rgba(255,255,255,0.1)" }
                  : {}
              }
              onClick={() => {
                if (isPlacementMode && draggedShip && onShipDrop) {
                  onShipDrop(
                    r,
                    c,
                    draggedShip.type,
                    draggedShip.length,
                    draggedShip.width,
                    isHorizontal
                  );
                } else if (!disabled) {
                  onCellClick?.(r, c);
                }
              }}
              onMouseEnter={() => isPlacementMode && setHoverCell({ r, c })}
              onMouseLeave={() => isPlacementMode && setHoverCell(null)}
              onDragOver={
                isPlacementMode ? (e) => handleDragOver(e, r, c) : undefined
              }
              onDrop={isPlacementMode ? (e) => handleDrop(e, r, c) : undefined}
              onDragLeave={isPlacementMode ? handleDragLeave : undefined}
              className={`relative rounded-sm transition-all duration-300 flex items-center justify-center cursor-pointer overflow-hidden
                ${
                  hit
                    ? "bg-red-500/20"
                    : miss
                    ? "bg-blue-500/20"
                    : isPreview
                    ? isValid
                      ? "bg-green-500/30 border-2 border-green-400"
                      : "bg-red-500/30 border-2 border-red-400"
                    : "bg-black/20 hover:bg-white/5"
                }
              `}
              style={{
                aspectRatio: "1/1",
              }}
            >
              {/* Ship Body */}
              {showShips && ship && (
                <div className="absolute inset-1.5 bg-nexus-blue/40 rounded-md border-2 border-nexus-blue/60 shadow-[0_0_15px_rgba(0,210,255,0.3)] z-0" />
              )}

              {/* Hit Marker */}
              {hit && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="w-4 h-4 rounded-full bg-red-500 shadow-[0_0_15px_rgba(239,68,68,1)] z-20"
                />
              )}

              {/* Miss Marker */}
              {miss && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="w-1.5 h-1.5 rounded-full bg-blue-300/50"
                />
              )}

              {/* Sunk Overlay with Explosion */}
              {ship?.sunk && hit && (
                <>
                  <div className="absolute inset-0 bg-red-900/80 z-20" />
                  <motion.div
                    key={`explosion-${r}-${c}`}
                    initial={{ scale: 0, opacity: 1 }}
                    animate={{ scale: 6, opacity: 0 }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className="absolute inset-0 bg-linear-to-tr from-orange-400 via-red-500 to-yellow-300 rounded-full z-30"
                  />
                  <motion.div
                    key={`ring-${r}-${c}`}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 3, opacity: [0, 1, 0] }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="absolute inset-0 border-4 border-orange-500 rounded-full z-30 pointer-events-none"
                  />
                  <motion.div
                    key={`emoji-${r}-${c}`}
                    initial={{ scale: 0, rotate: 0 }}
                    animate={{ scale: [0, 1.5, 1], rotate: [0, 180, 360] }}
                    transition={{ duration: 0.6 }}
                    className="absolute inset-0 flex items-center justify-center text-3xl z-40 pointer-events-none"
                  >
                    💥
                  </motion.div>
                </>
              )}
            </motion.div>
          );
        })
      )}
    </div>
  );
}
