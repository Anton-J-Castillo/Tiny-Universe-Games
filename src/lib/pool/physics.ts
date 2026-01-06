export interface Vector {
  x: number;
  y: number;
}

export interface Ball {
  id: number;
  position: Vector;
  velocity: Vector;
  radius: number;
  mass: number;
  isPocketed: boolean;
  type: "cue" | "solid" | "stripe" | "black";
  number: number;
}

export const TABLE_WIDTH = 800;
export const TABLE_HEIGHT = 400;
export const BALL_RADIUS = 12;
export const FRICTION = 0.99; // Less friction for longer rolls
export const WALL_BOUNCE = 0.7;
export const BALL_BOUNCE = 0.95;

export const dotProduct = (v1: Vector, v2: Vector): number => {
  return v1.x * v2.x + v1.y * v2.y;
};

export const normalize = (v: Vector): Vector => {
  const mag = Math.sqrt(v.x * v.x + v.y * v.y);
  if (mag === 0) return { x: 0, y: 0 };
  return { x: v.x / mag, y: v.y / mag };
};

export const getDistance = (v1: Vector, v2: Vector): number => {
  const dx = v1.x - v2.x;
  const dy = v1.y - v2.y;
  return Math.sqrt(dx * dx + dy * dy);
};

export function updatePhysics(balls: Ball[], deltaTime: number): Ball[] {
  // 1. Move balls
  balls.forEach((ball) => {
    if (ball.isPocketed) return;

    ball.position.x += ball.velocity.x * deltaTime;
    ball.position.y += ball.velocity.y * deltaTime;

    // Apply friction
    ball.velocity.x *= FRICTION;
    ball.velocity.y *= FRICTION;

    // Stop if very slow (lowered threshold for smoothness)
    if (Math.abs(ball.velocity.x) < 0.05) ball.velocity.x = 0;
    if (Math.abs(ball.velocity.y) < 0.05) ball.velocity.y = 0;
  });

  // 2. Wall collisions
  balls.forEach((ball) => {
    if (ball.isPocketed) return;

    if (ball.position.x - ball.radius < 0) {
      ball.position.x = ball.radius;
      ball.velocity.x *= -WALL_BOUNCE;
    } else if (ball.position.x + ball.radius > TABLE_WIDTH) {
      ball.position.x = TABLE_WIDTH - ball.radius;
      ball.velocity.x *= -WALL_BOUNCE;
    }

    if (ball.position.y - ball.radius < 0) {
      ball.position.y = ball.radius;
      ball.velocity.y *= -WALL_BOUNCE;
    } else if (ball.position.y + ball.radius > TABLE_HEIGHT) {
      ball.position.y = TABLE_HEIGHT - ball.radius;
      ball.velocity.y *= -WALL_BOUNCE;
    }
  });

  // 3. Ball-Ball collisions
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const b1 = balls[i];
      const b2 = balls[j];

      if (b1.isPocketed || b2.isPocketed) continue;

      const dist = getDistance(b1.position, b2.position);
      if (dist < b1.radius + b2.radius) {
        // Resolve overlap
        const overlap = (b1.radius + b2.radius - dist) / 2;
        const norm = normalize({
          x: b1.position.x - b2.position.x,
          y: b1.position.y - b2.position.y,
        });

        b1.position.x += norm.x * overlap;
        b1.position.y += norm.y * overlap;
        b2.position.x -= norm.x * overlap;
        b2.position.y -= norm.y * overlap;

        // Collision response (Elastic)
        const v1 = b1.velocity;
        const v2 = b2.velocity;

        const relativeVelocity = {
          x: v1.x - v2.x,
          y: v1.y - v2.y,
        };

        const velocityAlongNormal = dotProduct(relativeVelocity, norm);

        if (velocityAlongNormal > 0) continue; // Moving apart

        const impulse = -(1 + BALL_BOUNCE) * velocityAlongNormal;
        const totalMass = b1.mass + b2.mass;
        const scalar = impulse / totalMass;

        b1.velocity.x += scalar * b2.mass * norm.x;
        b1.velocity.y += scalar * b2.mass * norm.y;
        b2.velocity.x -= scalar * b1.mass * norm.x;
        b2.velocity.y -= scalar * b1.mass * norm.y;
      }
    }
  }

  return balls;
}

export function checkPockets(balls: Ball[]): {
  balls: Ball[];
  pocketedIds: number[];
} {
  const pocketRadius = 25;
  const pockets: Vector[] = [
    { x: 0, y: 0 },
    { x: TABLE_WIDTH / 2, y: 0 },
    { x: TABLE_WIDTH, y: 0 },
    { x: 0, y: TABLE_HEIGHT },
    { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT },
    { x: TABLE_WIDTH, y: TABLE_HEIGHT },
  ];

  const pocketedIds: number[] = [];
  balls.forEach((ball) => {
    if (ball.isPocketed) return;

    for (const pocket of pockets) {
      if (getDistance(ball.position, pocket) < pocketRadius) {
        ball.isPocketed = true;
        ball.velocity = { x: 0, y: 0 };
        pocketedIds.push(ball.id);
        break;
      }
    }
  });

  return { balls, pocketedIds };
}
