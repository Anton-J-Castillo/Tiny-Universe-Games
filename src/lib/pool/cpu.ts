import {
  Ball,
  Vector,
  getDistance,
  normalize,
  TABLE_WIDTH,
  TABLE_HEIGHT,
} from "./physics";

export interface CPUMove {
  velocity: Vector;
  targetBallId: number;
}

export function calculateCPUMove(
  balls: Ball[],
  cpuGroup: "solid" | "stripe" | "none",
  isEightBallLegal: boolean
): CPUMove | null {
  const cueBall = balls.find((b) => b.type === "cue" && !b.isPocketed);
  if (!cueBall) return null;

  const pockets: Vector[] = [
    { x: 0, y: 0 },
    { x: TABLE_WIDTH / 2, y: 0 },
    { x: TABLE_WIDTH, y: 0 },
    { x: 0, y: TABLE_HEIGHT },
    { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT },
    { x: TABLE_WIDTH, y: TABLE_HEIGHT },
  ];

  // 1. Identify target balls
  const targets = balls.filter((b) => {
    if (b.isPocketed || b.type === "cue") return false;
    if (isEightBallLegal) return b.type === "black";
    if (cpuGroup === "none") return b.type !== "black";
    return b.type === cpuGroup;
  });

  if (targets.length === 0) return null;

  let bestShot: CPUMove | null = null;
  let bestScore = -Infinity;

  // 2. Evaluate shots
  for (const target of targets) {
    for (const pocket of pockets) {
      const targetToPocket = {
        x: pocket.x - target.position.x,
        y: pocket.y - target.position.y,
      };
      const distToPocket = Math.sqrt(
        targetToPocket.x ** 2 + targetToPocket.y ** 2
      );
      const dirToPocket = normalize(targetToPocket);

      // ghost ball position is opposite to the pocket from the target ball
      // impact spot = target.pos - dirToPocket * (radius*2)
      const impactSpot = {
        x: target.position.x - dirToPocket.x * (target.radius * 2),
        y: target.position.y - dirToPocket.y * (target.radius * 2),
      };

      const cueToImpact = {
        x: impactSpot.x - cueBall.position.x,
        y: impactSpot.y - cueBall.position.y,
      };
      const distToImpact = Math.sqrt(cueToImpact.x ** 2 + cueToImpact.y ** 2);
      const dirToImpact = normalize(cueToImpact);

      // Check if cue ball can hit the impact spot without hitting other balls first
      let pathBlocked = false;
      for (const other of balls) {
        if (
          other.id === cueBall.id ||
          other.id === target.id ||
          other.isPocketed
        )
          continue;

        // dist from line (cue -> impact) to other.position
        const d = distFromPointToLine(
          cueBall.position,
          impactSpot,
          other.position
        );
        if (d < cueBall.radius + other.radius) {
          pathBlocked = true;
          break;
        }
      }

      if (pathBlocked) continue;

      // Scoring: prefer shorter distances and straighter shots
      const dot = dirToImpact.x * dirToPocket.x + dirToImpact.y * dirToPocket.y;
      const score = dot * 100 - distToImpact * 0.1 - distToPocket * 0.1;

      if (score > bestScore) {
        bestScore = score;
        const powerMultiplier = 35; // Increased power for better play
        bestShot = {
          velocity: {
            x: dirToImpact.x * powerMultiplier,
            y: dirToImpact.y * powerMultiplier,
          },
          targetBallId: target.id,
        };
      }
    }
  }

  // If no clear shot, just hit a target randomly with MODERATE power to avoid getting stuck
  if (!bestShot && targets.length > 0) {
    const randomTarget = targets[Math.floor(Math.random() * targets.length)];
    const dir = normalize({
      x: randomTarget.position.x - cueBall.position.x,
      y: randomTarget.position.y - cueBall.position.y,
    });
    bestShot = {
      velocity: { x: dir.x * 25, y: dir.y * 25 },
      targetBallId: randomTarget.id,
    };
  }

  return bestShot;
}

function distFromPointToLine(start: Vector, end: Vector, p: Vector): number {
  const L2 = (end.x - start.x) ** 2 + (end.y - start.y) ** 2;
  if (L2 === 0) return getDistance(p, start);
  const t = Math.max(
    0,
    Math.min(
      1,
      ((p.x - start.x) * (end.x - start.x) +
        (p.y - start.y) * (end.y - start.y)) /
        L2
    )
  );
  const projection = {
    x: start.x + t * (end.x - start.x),
    y: start.y + t * (end.y - start.y),
  };
  return getDistance(p, projection);
}
