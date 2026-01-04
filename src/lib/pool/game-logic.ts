import { Ball, TABLE_WIDTH, TABLE_HEIGHT, BALL_RADIUS } from "./physics";

export type BallGroup = "solids" | "stripes";

export interface PoolGameState {
  balls: Ball[];
  turn: number;
  players: { id: string; group?: BallGroup }[];
  phase: "break" | "playing" | "foul" | "end";
  pottingHistory: number[];
  firstBallTouched?: number;
}

export function initBalls(): Ball[] {
  const balls: Ball[] = [];
  const startX = TABLE_WIDTH * 0.7;
  const startY = TABLE_HEIGHT / 2;

  // Cue Ball
  balls.push({
    id: 0,
    position: { x: TABLE_WIDTH * 0.25, y: TABLE_HEIGHT / 2 },
    velocity: { x: 0, y: 0 },
    radius: BALL_RADIUS,
    mass: 1,
    isPocketed: false,
    type: "cue",
    number: 0,
  });

  // Triangle setup
  const rows = 5;
  let ballIdx = 1;
  const numbers = [1, 9, 2, 10, 8, 3, 11, 7, 14, 4, 12, 5, 13, 6, 15]; // Standard rack pattern approx

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col <= row; col++) {
      const x = startX + row * (BALL_RADIUS * 1.75);
      const y = startY + (col - row / 2) * (BALL_RADIUS * 2.1);

      const num = numbers[ballIdx - 1];
      let type: "solid" | "stripe" | "black" = "solid";
      if (num === 8) type = "black";
      else if (num > 8) type = "stripe";

      balls.push({
        id: ballIdx,
        position: { x, y },
        velocity: { x: 0, y: 0 },
        radius: BALL_RADIUS,
        mass: 1,
        isPocketed: false,
        type,
        number: num,
      });
      ballIdx++;
    }
  }

  return balls;
}

export function getBallColor(number: number): string {
  const colors: Record<number, string> = {
    0: "#FFFFFF", // Cue
    1: "#FFFF00", // Yellow
    2: "#0000FF", // Blue
    3: "#FF0000", // Red
    4: "#800080", // Purple
    5: "#FFA500", // Orange
    6: "#008000", // Green
    7: "#800000", // Maroon
    8: "#000000", // Black
    9: "#FFFF00", // Yellow Stripe
    10: "#0000FF", // Blue Stripe
    11: "#FF0000", // Red Stripe
    12: "#800080", // Purple Stripe
    13: "#FFA500", // Orange Stripe
    14: "#008000", // Green Stripe
    15: "#800000", // Maroon Stripe
  };
  return colors[number] || "#FFFFFF";
}
