export type ShipType =
  | "carrier"
  | "battleship"
  | "destroyer"
  | "submarine"
  | "patrolBoat";

export interface Ship {
  type: ShipType;
  length: number;
  width: number;
  positions: { r: number; c: number }[];
  hits: number;
  sunk: boolean;
  horizontal: boolean;
}

export const SHIPS_CONFIG: { type: ShipType; length: number; width: number }[] =
  [
    { type: "carrier", length: 5, width: 2 },
    { type: "battleship", length: 3, width: 2 },
    { type: "destroyer", length: 4, width: 1 },
    { type: "submarine", length: 3, width: 1 },
    { type: "patrolBoat", length: 2, width: 1 },
    { type: "patrolBoat", length: 2, width: 1 }, // Second patrol boat
  ];

export const GRID_SIZE = 10;

export function createEmptyGrid() {
  return Array(GRID_SIZE)
    .fill(null)
    .map(() => Array(GRID_SIZE).fill(null));
}

export function isValidPlacement(
  ships: Ship[],
  r: number,
  c: number,
  length: number,
  width: number,
  horizontal: boolean
): boolean {
  // Calculate all positions this ship would occupy
  for (let w = 0; w < width; w++) {
    for (let l = 0; l < length; l++) {
      const row = horizontal ? r + w : r + l;
      const col = horizontal ? c + l : c + w;

      // Check bounds
      if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE)
        return false;

      // Check overlap
      for (const ship of ships) {
        if (ship.positions.some((p) => p.r === row && p.c === col))
          return false;
      }
    }
  }
  return true;
}

export function generateShipPositions(
  r: number,
  c: number,
  length: number,
  width: number,
  horizontal: boolean
): { r: number; c: number }[] {
  const positions: { r: number; c: number }[] = [];
  for (let w = 0; w < width; w++) {
    for (let l = 0; l < length; l++) {
      positions.push({
        r: horizontal ? r + w : r + l,
        c: horizontal ? c + l : c + w,
      });
    }
  }
  return positions;
}
