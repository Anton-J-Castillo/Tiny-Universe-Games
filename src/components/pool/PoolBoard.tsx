"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  Ball,
  TABLE_WIDTH,
  TABLE_HEIGHT,
  updatePhysics,
  checkPockets,
} from "@/lib/pool/physics";

const POWER_METER_WIDTH = 40;
const POWER_METER_X = TABLE_WIDTH + 60;
const POWER_METER_Y = 100;
const POWER_METER_HEIGHT = TABLE_HEIGHT - 200;
import { getBallColor } from "@/lib/pool/game-logic";

interface PoolBoardProps {
  balls: Ball[];
  onShoot: (velocity: { x: number; y: number }) => void;
  isMyTurn: boolean;
  onStateUpdate: (balls: Ball[]) => void;
  myGroup: "solid" | "stripe" | "none";
}

export function PoolBoard({
  balls: initialBalls,
  onShoot,
  isMyTurn,
  onStateUpdate,
  myGroup,
}: PoolBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [balls, setBalls] = useState<Ball[]>(initialBalls);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const [aimAngle, setAimAngle] = useState(0); // in radians
  const [powerPullback, setPowerPullback] = useState(0); // 0 to 1
  const [isAiming, setIsAiming] = useState(false);
  const [isDraggingPower, setIsDraggingPower] = useState(false);
  const requestRef = useRef<number>(null);
  const lastTimeRef = useRef<number>(null);
  const wasMovingRef = useRef(false);

  useEffect(() => {
    setBalls(initialBalls);
  }, [initialBalls]);

  const animate = useCallback(
    function loop(time: number) {
      if (lastTimeRef.current !== null && lastTimeRef.current !== undefined) {
        const deltaTime = (time - lastTimeRef.current) / 16; // Standardize to ~60fps

        let currentBalls = [...balls];
        const isMoving = currentBalls.some(
          (b) => b.velocity.x !== 0 || b.velocity.y !== 0
        );

        if (isMoving) {
          currentBalls = updatePhysics(currentBalls, deltaTime);
          const result = checkPockets(currentBalls);
          currentBalls = result.balls;
          setBalls(currentBalls);
          onStateUpdate(currentBalls);
          wasMovingRef.current = true;
        } else if (wasMovingRef.current) {
          // Final update when stopping to trigger turn logic
          onStateUpdate(currentBalls);
          wasMovingRef.current = false;
        }
      }
      lastTimeRef.current = time;
      requestRef.current = requestAnimationFrame(loop);
    },
    [balls, onStateUpdate]
  );

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current !== null) cancelAnimationFrame(requestRef.current);
    };
  }, [animate]);

  // Adjust canvas width for power meter
  const totalWidth = TABLE_WIDTH + 150;
  const totalHeight = TABLE_HEIGHT;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear
    ctx.clearRect(0, 0, totalWidth, totalHeight);

    // Draw Table
    ctx.fillStyle = "#166534"; // Forest Green Cloth
    ctx.fillRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);

    // Draw Table Border (Wood Rails)
    ctx.strokeStyle = "#451a03"; // Dark Mahogany
    ctx.lineWidth = 20;
    ctx.strokeRect(-10, -10, TABLE_WIDTH + 20, TABLE_HEIGHT + 20);

    // Draw Pockets
    ctx.fillStyle = "#000000";
    const pocketRadius = 22; // Slightly smaller for challenge
    const pockets = [
      [0, 0],
      [TABLE_WIDTH / 2, 0],
      [TABLE_WIDTH, 0],
      [0, TABLE_HEIGHT],
      [TABLE_WIDTH / 2, TABLE_HEIGHT],
      [TABLE_WIDTH, TABLE_HEIGHT],
    ];
    pockets.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, pocketRadius, 0, Math.PI * 2);
      ctx.fill();

      // Pocket rim
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Draw Balls
    balls.forEach((ball) => {
      if (ball.isPocketed) return;

      ctx.beginPath();
      ctx.arc(ball.position.x, ball.position.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = getBallColor(ball.number);
      ctx.fill();

      // Highlight/Shine
      const gradient = ctx.createRadialGradient(
        ball.position.x - ball.radius * 0.3,
        ball.position.y - ball.radius * 0.3,
        ball.radius * 0.1,
        ball.position.x,
        ball.position.y,
        ball.radius
      );
      gradient.addColorStop(0, "rgba(255, 255, 255, 0.4)");
      gradient.addColorStop(1, "rgba(0, 0, 0, 0.2)");
      ctx.fillStyle = gradient;
      ctx.fill();

      // Stripe overlay
      if (ball.type === "stripe") {
        ctx.beginPath();
        ctx.rect(
          ball.position.x - ball.radius,
          ball.position.y - ball.radius / 2,
          ball.radius * 2,
          ball.radius
        );
        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.fill();
        // Redraw number area
      }

      // Ball Number
      if (ball.number !== 0) {
        ctx.beginPath();
        ctx.arc(
          ball.position.x,
          ball.position.y,
          ball.radius / 2,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();

        ctx.fillStyle = "#000000";
        ctx.font = `bold ${ball.radius}px Inter`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ball.number.toString(), ball.position.x, ball.position.y);
      }
    });

    // Draw Aim Line & Guidelines
    if ((isAiming || isDraggingPower) && isMyTurn) {
      const cueBall = balls.find((b) => b.type === "cue" && !b.isPocketed);
      if (cueBall) {
        const aimDir = { x: Math.cos(aimAngle), y: Math.sin(aimAngle) };

        // 1. Predictive Guideline
        let hitBall: Ball | null = null;
        let minHitDist = 2000;

        balls.forEach((b) => {
          if (b.id === cueBall.id || b.isPocketed) return;

          // Ray-Circle Intersection
          const L = {
            x: b.position.x - cueBall.position.x,
            y: b.position.y - cueBall.position.y,
          };
          const tca = L.x * aimDir.x + L.y * aimDir.y;
          if (tca < 0) return;

          const d2 = L.x * L.x + L.y * L.y - tca * tca;
          const r2 = (cueBall.radius + b.radius) * (cueBall.radius + b.radius);
          if (d2 > r2) return;

          const thc = Math.sqrt(r2 - d2);
          const t0 = tca - thc;

          if (t0 < minHitDist) {
            minHitDist = t0;
            hitBall = b;
          }
        });

        // Draw Cue Ball Trajectory
        ctx.beginPath();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
        ctx.moveTo(cueBall.position.x, cueBall.position.y);
        const lineEnd = {
          x: cueBall.position.x + aimDir.x * (hitBall ? minHitDist : 1000),
          y: cueBall.position.y + aimDir.y * (hitBall ? minHitDist : 1000),
        };
        ctx.lineTo(lineEnd.x, lineEnd.y);
        ctx.stroke();

        // Draw Target Ball Prediction
        if (hitBall) {
          const hb = hitBall as Ball;
          const normal = {
            x: hb.position.x - lineEnd.x,
            y: hb.position.y - lineEnd.y,
          };
          const mag = Math.sqrt(normal.x * normal.x + normal.y * normal.y);
          const targetDir = { x: normal.x / mag, y: normal.y / mag };

          ctx.beginPath();
          ctx.moveTo(hb.position.x, hb.position.y);
          ctx.lineTo(
            hb.position.x + targetDir.x * 100,
            hb.position.y + targetDir.y * 100
          );
          ctx.stroke();

          // Ghost Ball at impact
          ctx.beginPath();
          ctx.arc(lineEnd.x, lineEnd.y, cueBall.radius, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // 2. Physical Cue Stick
        const cueLength = 300;
        const cueWidth = 8;
        const pullBack = powerPullback * 60;

        ctx.save();
        ctx.translate(cueBall.position.x, cueBall.position.y);
        ctx.rotate(aimAngle + Math.PI); // Point away from aim
        ctx.translate(cueBall.radius + 10 + pullBack, 0); // Offset from ball + pull back

        // Cue Taper
        const grad = ctx.createLinearGradient(0, 0, cueLength, 0);
        grad.addColorStop(0, "#f3f4f6"); // Tip (white)
        grad.addColorStop(0.05, "#d1d5db");
        grad.addColorStop(0.1, "#92400e"); // Wood
        grad.addColorStop(0.9, "#451a03"); // Dark end

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -cueWidth / 4);
        ctx.lineTo(cueLength, -cueWidth / 2);
        ctx.lineTo(cueLength, cueWidth / 2);
        ctx.lineTo(0, cueWidth / 4);
        ctx.closePath();
        ctx.fill();

        // Leather tip
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(0, -cueWidth / 4, 2, cueWidth / 2);

        ctx.restore();
      }
    }

    // 3. Draw Power Meter Channel
    ctx.save();
    ctx.translate(POWER_METER_X, POWER_METER_Y);

    // Background slot
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.roundRect(0, 0, POWER_METER_WIDTH, POWER_METER_HEIGHT, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.stroke();

    // The Vertical Cue Stick
    const verticalCuePullback = powerPullback * (POWER_METER_HEIGHT * 0.8);
    ctx.translate(POWER_METER_WIDTH / 2, verticalCuePullback);

    const vCueLength = POWER_METER_HEIGHT;
    const vCueWidth = 12;
    const vGrad = ctx.createLinearGradient(0, 0, 0, vCueLength);
    vGrad.addColorStop(0, "#f3f4f6"); // Tip
    vGrad.addColorStop(0.1, "#92400e"); // Wood
    vGrad.addColorStop(0.9, "#451a03"); // Dark end

    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.moveTo(-vCueWidth / 2, 0);
    ctx.lineTo(vCueWidth / 2, 0);
    ctx.lineTo(vCueWidth / 4, vCueLength);
    ctx.lineTo(-vCueWidth / 4, vCueLength);
    ctx.closePath();
    ctx.fill();

    // Tip
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-vCueWidth / 2, 0, vCueWidth, 4);

    ctx.restore();

    // 4. Draw Group Ball Indicator above power meter
    if (myGroup !== "none") {
      ctx.save();
      const ballX = POWER_METER_X + POWER_METER_WIDTH / 2;
      const ballY = POWER_METER_Y - 30;
      const r = 10;

      ctx.beginPath();
      ctx.arc(ballX, ballY, r, 0, Math.PI * 2);
      ctx.fillStyle = myGroup === "solid" ? "#dc2626" : "#FFFFFF"; // Red for solid (standard 1-7), White for stripe base
      ctx.fill();

      if (myGroup === "stripe") {
        ctx.beginPath();
        ctx.arc(ballX, ballY, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = "#2563eb"; // Blue stripe
        ctx.fillRect(ballX - r, ballY - r / 2, r * 2, r);
      }

      // Shine
      const grad = ctx.createRadialGradient(
        ballX - 3,
        ballY - 3,
        1,
        ballX,
        ballY,
        r
      );
      grad.addColorStop(0, "rgba(255,255,255,0.4)");
      grad.addColorStop(1, "rgba(0,0,0,0.1)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ballX, ballY, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }, [
    balls,
    isMyTurn,
    aimAngle,
    powerPullback,
    isAiming,
    isDraggingPower,
    totalWidth,
    totalHeight,
    dragStart,
    myGroup,
  ]);

  const updateAim = (x: number, y: number) => {
    const cueBall = balls.find((b) => b.type === "cue" && !b.isPocketed);
    if (cueBall) {
      const angle = Math.atan2(y - cueBall.position.y, x - cueBall.position.x);
      setAimAngle(angle);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isMyTurn) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) * (totalWidth / rect.width);
    const y = (e.clientY - rect.top) * (totalHeight / rect.height);

    if (x >= POWER_METER_X - 20) {
      setIsDraggingPower(true);
      setDragStart({ x, y });
    } else if (x <= TABLE_WIDTH && x >= 0 && y <= TABLE_HEIGHT && y >= 0) {
      setIsAiming(true);
      updateAim(x, y);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isMyTurn) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) * (totalWidth / rect.width);
    const y = (e.clientY - rect.top) * (totalHeight / rect.height);

    if (isAiming) {
      updateAim(x, y);
    } else if (isDraggingPower) {
      const deltaY = Math.max(0, y - dragStart.y);
      setPowerPullback(Math.min(1, deltaY / (POWER_METER_HEIGHT * 0.85)));
    }
  };

  const handleMouseUp = () => {
    if (isDraggingPower && powerPullback > 0.05) {
      const power = powerPullback * 40; // Scale to physics velocity
      const velocity = {
        x: Math.cos(aimAngle) * power,
        y: Math.sin(aimAngle) * power,
      };
      onShoot(velocity);
    }
    setIsAiming(false);
    setIsDraggingPower(false);
    setPowerPullback(0);
  };

  return (
    <div className="relative flex flex-col items-center gap-6">
      <canvas
        ref={canvasRef}
        width={totalWidth}
        height={totalHeight}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="rounded-3xl shadow-[0_0_50px_rgba(0,0,0,0.5)] cursor-crosshair touch-none border border-white/10"
      />
    </div>
  );
}
