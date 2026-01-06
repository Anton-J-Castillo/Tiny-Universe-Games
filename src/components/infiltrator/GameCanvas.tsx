"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";

// --- CONFIG ---
const TILE_SIZE = 64;
const PLAYER_SIZE = 48;
const MOVE_SPEED = 240;
const FOV_RADIUS = 350;
const MAP_WIDTH = 50;
const MAP_HEIGHT = 50;

// Named Rooms Layout
const ROOMS = [
  { name: "Cafeteria", x: 20, y: 3, w: 10, h: 8 },
  { name: "Medbay", x: 12, y: 14, w: 6, h: 6 },
  { name: "Upper Engine", x: 4, y: 8, w: 6, h: 8 },
  { name: "Lower Engine", x: 4, y: 34, w: 6, h: 8 },
  { name: "Reactor", x: 1, y: 18, w: 6, h: 14 },
  { name: "Security", x: 12, y: 22, w: 6, h: 6 },
  { name: "Electrical", x: 14, y: 32, w: 8, h: 6 },
  { name: "Storage", x: 22, y: 40, w: 10, h: 8 },
  { name: "Admin", x: 34, y: 32, w: 6, h: 6 },
  { name: "Weapons", x: 40, y: 10, w: 8, h: 6 },
  { name: "O2", x: 35, y: 18, w: 6, h: 6 },
  { name: "Navigation", x: 44, y: 22, w: 6, h: 8 },
  { name: "Shields", x: 35, y: 40, w: 8, h: 6 },
  { name: "Comms", x: 28, y: 44, w: 6, h: 5 }, // Added Comms
];

const generateShipMap = () => {
  const map = Array(MAP_HEIGHT)
    .fill(0)
    .map(() => Array(MAP_WIDTH).fill(1));
  const carveRect = (x: number, y: number, w: number, h: number) => {
    for (let cy = y; cy < y + h; cy++) {
      for (let cx = x; cx < x + w; cx++) {
        if (cy > 0 && cy < MAP_HEIGHT - 1 && cx > 0 && cx < MAP_WIDTH - 1) {
          map[cy][cx] = 0;
        }
      }
    }
  };

  // 1. Carve Rooms
  ROOMS.forEach((r) => carveRect(r.x, r.y, r.w, r.h));

  // 2. Carve Guaranteed Connectivity (Corridors)
  // We use wide corridors (width 4) to ensure they hit the rooms

  // Left Vertical Spine (Reactor <-> Engines)
  carveRect(6, 6, 4, 38);

  // Top Horizontal Highway (Engines <-> Cafe <-> Weapons)
  carveRect(5, 6, 40, 4);

  // Bottom Horizontal Highway (Engines <-> Elec <-> Shields)
  carveRect(5, 40, 35, 4);

  // Middle Vertical Spines
  carveRect(18, 12, 4, 30); // Connecting Medbay, Sec, Elec
  carveRect(38, 12, 4, 30); // Connecting Weapons, O2, Admin, Shields

  // Central Cross (Cafe <-> Storage)
  carveRect(24, 10, 4, 30);

  // Specific connectors for offset rooms
  carveRect(10, 24, 10, 4); // Security <-> Middle

  return map;
};

const INITIAL_MAP = generateShipMap();

interface PlayerState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  direction: "DOWN" | "UP" | "LEFT" | "RIGHT";
}

interface GameCanvasProps {
  mapSrc: string;
  spriteSrc: string;
}

export default function GameCanvas({ spriteSrc }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [debugInfo, setDebugInfo] = useState({ spriteLoaded: false, fps: 0 });
  const [enableVision, setEnableVision] = useState(true);

  const spriteImg = useRef<HTMLImageElement | null>(null);

  const player = useRef<PlayerState>({
    id: "local",
    x: 25 * TILE_SIZE,
    y: 6 * TILE_SIZE, // Start in Cafeteria
    vx: 0,
    vy: 0,
    direction: "DOWN",
  });

  const keys = useRef<Record<string, boolean>>({});
  const mapRef = useRef(INITIAL_MAP);

  // --- ASSETS AND SPRITE PROCESSING ---
  useEffect(() => {
    const s = new Image();
    s.src = spriteSrc;
    s.crossOrigin = "Anonymous";

    s.onload = () => {
      // Automatically remove background color (Chroma Key)
      try {
        const canvas = document.createElement("canvas");
        canvas.width = s.width;
        canvas.height = s.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("No Context");

        ctx.drawImage(s, 0, 0);
        const imgData = ctx.getImageData(0, 0, s.width, s.height);
        const data = imgData.data;

        // Sample Top-Left Pixel as Background Color
        const bgR = data[0];
        const bgG = data[1];
        const bgB = data[2];

        const tol = 40; // Tolerance

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          if (
            Math.abs(r - bgR) < tol &&
            Math.abs(g - bgG) < tol &&
            Math.abs(b - bgB) < tol
          ) {
            data[i + 3] = 0; // Set Alpha to 0
          }
        }

        ctx.putImageData(imgData, 0, 0);

        const processed = new Image();
        processed.src = canvas.toDataURL();
        spriteImg.current = processed;
        setDebugInfo((prev) => ({ ...prev, spriteLoaded: true }));
      } catch (e) {
        console.error("Sprite Process Error", e);
        // Fallback to raw image if CORs/Canvas fails
        spriteImg.current = s;
        setDebugInfo((prev) => ({ ...prev, spriteLoaded: true }));
      }
    };

    s.onerror = () =>
      setDebugInfo((prev) => ({ ...prev, spriteLoaded: false }));

    const handleDown = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
      if (e.code === "KeyV") setEnableVision((v) => !v);
    };
    const handleUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    window.addEventListener("keydown", handleDown);
    window.addEventListener("keyup", handleUp);
    return () => {
      window.removeEventListener("keydown", handleDown);
      window.removeEventListener("keyup", handleUp);
    };
  }, [spriteSrc]);

  // --- GAME LOOP ---
  useEffect(() => {
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;

    const resize = () => {
      if (canvasRef.current?.parentElement) {
        canvasRef.current.width = canvasRef.current.parentElement.clientWidth;
        canvasRef.current.height = window.innerHeight * 0.8;
      }
    };
    resize();
    window.addEventListener("resize", resize);

    let lastTime = performance.now();
    let frameId: number;

    const loop = (time: number) => {
      const dt = (time - lastTime) / 1000;
      lastTime = time;
      update(dt);
      draw(ctx);
      setDebugInfo((prev) => ({ ...prev, fps: Math.round(1 / dt) }));
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
    };
  }, [enableVision, update, draw]);

  const update = useCallback((dt: number) => {
    const p = player.current;
    p.vx = 0;
    p.vy = 0;

    if (keys.current["KeyW"] || keys.current["ArrowUp"]) p.vy = -MOVE_SPEED;
    if (keys.current["KeyS"] || keys.current["ArrowDown"]) p.vy = MOVE_SPEED;
    if (keys.current["KeyA"] || keys.current["ArrowLeft"]) p.vx = -MOVE_SPEED;
    if (keys.current["KeyD"] || keys.current["ArrowRight"]) p.vx = MOVE_SPEED;

    if (p.vx !== 0 && p.vy !== 0) {
      p.vx *= 0.707;
      p.vy *= 0.707;
    }

    const nextX = p.x + p.vx * dt;
    const nextY = p.y + p.vy * dt;

    if (!isSolid(nextX, p.y)) p.x = nextX;
    if (!isSolid(p.x, nextY)) p.y = nextY;

    if (p.vy < 0) p.direction = "UP";
    else if (p.vy > 0) p.direction = "DOWN";
    else if (p.vx < 0) p.direction = "LEFT";
    else if (p.vx > 0) p.direction = "RIGHT";
  };

  const isSolid = (x: number, y: number) => {
    const margin = PLAYER_SIZE / 3;
    const left = Math.floor((x - margin) / TILE_SIZE);
    const right = Math.floor((x + margin) / TILE_SIZE);
    const top = Math.floor((y - margin) / TILE_SIZE);
    const bottom = Math.floor((y + margin) / TILE_SIZE);
    if (left < 0 || right >= MAP_WIDTH || top < 0 || bottom >= MAP_HEIGHT)
      return true;
    if (mapRef.current[top][left] === 1) return true;
    if (mapRef.current[top][right] === 1) return true;
    if (mapRef.current[bottom][left] === 1) return true;
    if (mapRef.current[bottom][right] === 1) return true;
    return false;
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const p = player.current;

    const camX = Math.floor(W / 2 - p.x);
    const camY = Math.floor(H / 2 - p.y);

    // 1. Background
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(camX, camY);

    // 2. Map Rendering
    const startCol = Math.floor(-camX / TILE_SIZE);
    const endCol = startCol + W / TILE_SIZE + 2;
    const startRow = Math.floor(-camY / TILE_SIZE);
    const endRow = startRow + H / TILE_SIZE + 2;

    for (let r = Math.max(0, startRow); r < Math.min(MAP_HEIGHT, endRow); r++) {
      for (
        let c = Math.max(0, startCol);
        c < Math.min(MAP_WIDTH, endCol);
        c++
      ) {
        const tile = mapRef.current[r][c];
        const px = c * TILE_SIZE;
        const py = r * TILE_SIZE;

        if (tile === 0) {
          // Floor
          ctx.fillStyle = "#3a3a45";
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = "#444455";
          ctx.lineWidth = 1;
          ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
        } else {
          // Wall
          ctx.fillStyle = "#1e1e24";
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = "#5e6e80";
          ctx.fillRect(px, py, TILE_SIZE, 6); // Top
          ctx.strokeStyle = "#111";
          ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // 3. Player Rendering
    if (spriteImg.current && debugInfo.spriteLoaded) {
      const sheetW = spriteImg.current.width;
      const sheetH = spriteImg.current.height;
      const cols = 3;
      const rows = 4;
      const frameW = sheetW / cols;
      const frameH = sheetH / rows;

      let row = 0;
      let flipX = false;

      if (p.direction === "DOWN") row = 1;
      if (p.direction === "UP") row = 2;
      if (p.direction === "LEFT") {
        row = 3;
        flipX = false;
      }
      if (p.direction === "RIGHT") {
        row = 3;
        flipX = true;
      }

      const isMoving = p.vx !== 0 || p.vy !== 0;
      if (!isMoving) row = 0;

      const frame = isMoving ? Math.floor((performance.now() / 150) % cols) : 0;

      // Shadow
      ctx.fillStyle = "rgba(0,0,0, 0.4)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 20, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(p.x, p.y);
      if (flipX) ctx.scale(-1, 1);

      // Draw Sprite
      ctx.drawImage(
        spriteImg.current,
        frame * frameW,
        row * frameH,
        frameW,
        frameH,
        -32,
        -32,
        64,
        64
      );
      ctx.restore();
    } else {
      // Fallback
      ctx.fillStyle = "#00ff00";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // Exit Camera

    // 4. Fog of War
    if (enableVision) {
      const poly = computeVision(p.x, p.y);
      ctx.globalCompositeOperation = "destination-out"; // Carve hole in black

      // Create a 'Light' gradient brush
      // We draw the Visibility Polygon with this gradient
      // Center is opaque (removes black), Edge is transparent (keeps black)
      // Wait, dest-out: 1=Remove, 0=Keep.

      const screenPx = W / 2;
      const screenPy = H / 2;

      const grad = ctx.createRadialGradient(
        screenPx,
        screenPy,
        FOV_RADIUS * 0.6,
        screenPx,
        screenPy,
        FOV_RADIUS
      );
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(1, "rgba(255,255,255,0)");

      // Fullscreen darkness backing? No, we draw darkness later?
      // Method:
      // 1. Draw World (Done)
      // 2. Draw 'Darkness Overlay' (Fullscreen Black)
      // 3. Cut hole in Darkness Overlay

      // But we already drew the world. So we need to draw semi-transparent black on top?
      // Or full black.

      ctx.save();
      ctx.globalCompositeOperation = "source-over"; // New layer logic

      // Create a separate 'mask' canvas or just simple path fill?
      // Simple:

      // 1. Define region that IS visible (Poly).
      // 2. Define region that IS NOT visible (Rect - Poly).
      // 3. Fill NOT visible with Black.

      // Easy way:
      ctx.beginPath();
      ctx.rect(0, 0, W, H); // Outer
      if (poly.length > 0) {
        ctx.moveTo(poly[0].x + camX, poly[0].y + camY);
        for (const pt of poly) ctx.lineTo(pt.x + camX, pt.y + camY);
        ctx.closePath(); // Inner
      }
      ctx.fillStyle = "black";
      ctx.fill("evenodd"); // Fills everything *outside* the poly

      // Now adding soft edges?
      // The sharp polygon is harsh.
      // We can draw a radial gradient 'glow' at the player pos to soften it?
      // But walls constrain the glow.

      // For MVP 2.0: The sharp raycast is fine and authentic to simple 2D games.

      ctx.restore();
    }

    // 5. MINIMAP
    // Draw in top right
    const mmScale = 3;
    const mmW = MAP_WIDTH * mmScale;
    const mmH = MAP_HEIGHT * mmScale;
    const mmX = W - mmW - 20;
    const mmY = 20;

    // MM Background
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(mmX, mmY, mmW, mmH);
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.strokeRect(mmX, mmY, mmW, mmH);

    // MM Walls
    ctx.fillStyle = "rgba(100,100,100,0.8)";
    for (let r = 0; r < MAP_HEIGHT; r++) {
      for (let c = 0; c < MAP_WIDTH; c++) {
        if (mapRef.current[r][c] === 1) {
          ctx.fillRect(mmX + c * mmScale, mmY + r * mmScale, mmScale, mmScale);
        }
      }
    }

    // MM Player
    ctx.fillStyle = "#00ff00";
    ctx.beginPath();
    ctx.arc(
      mmX + (p.x / TILE_SIZE) * mmScale,
      mmY + (p.y / TILE_SIZE) * mmScale,
      3,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Debug Text
    ctx.fillStyle = "white";
    ctx.font = "12px monospace";
    ctx.fillText(`FPS: ${debugInfo.fps}`, 10, 20);
    ctx.fillText(`Mode: ${enableVision ? "FOG" : "ALL"}`, 10, 35);
  };

  const computeVision = (startX: number, startY: number) => {
    const points = [];
    const rays = 180;
    for (let i = 0; i < rays; i++) {
      const angle = (Math.PI * 2 * i) / rays;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);

      let dist = 0;
      let hit = false;
      while (!hit && dist < FOV_RADIUS) {
        dist += TILE_SIZE / 2;
        const cx = startX + dx * dist;
        const cy = startY + dy * dist;
        if (isSolid(cx, cy)) hit = true;
      }
      points.push({ x: startX + dx * dist, y: startY + dy * dist });
    }
    return points;
  };

  return (
    <div className="flex flex-col items-center justify-center p-4 w-full h-screen bg-[#050505] overflow-hidden">
      <canvas
        ref={canvasRef}
        className="border border-white/10 shadow-2xl bg-black"
      />
      <div className="absolute inset-x-0 bottom-4 flex justify-center text-gray-500 text-xs uppercase font-bold">
        WASD to Move • V to Toggle Vision
      </div>
    </div>
  );
}
