"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";

interface Point {
  x: number;
  y: number;
}

export interface DrawPath {
  points: Point[];
  color: string;
  width: number;
  tool: "pencil" | "marker" | "paintbrush" | "eraser" | "bucket";
}

interface DrawingCanvasProps {
  isDrawer: boolean;
  onDraw?: (path: DrawPath) => void;
  remotePath?: DrawPath | null;
  clearTrigger?: number;
}

export default function DrawingCanvas({
  isDrawer,
  onDraw,
  remotePath,
  clearTrigger,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState("#000000");
  const [tool, setTool] = useState<
    "pencil" | "marker" | "paintbrush" | "eraser" | "bucket"
  >("pencil");
  const [brushSize, setBrushSize] = useState(5);
  const currentPath = useRef<Point[]>([]);

  // History for undo/redo
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyStep, setHistoryStep] = useState(-1);

  const colors = [
    "#000000", // Black
    "#ffffff", // White
    "#ff4747", // Neon Red
    "#39ff14", // Neon Green
    "#00d2ff", // Nexus Cyan
    "#bc13fe", // Neon Purple
    "#ffd700", // Gold
    "#ffa500", // Orange
    "#ff00ff", // Magenta
  ];

  const saveHistory = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;
    if (!canvas || !ctx) return;

    const newState = ctx.getImageData(0, 0, canvas.width, canvas.height);

    setHistory((prev) => {
      const newHistory = prev.slice(0, historyStep + 1);
      // Limit history to 20 steps to save memory
      if (newHistory.length > 20) newHistory.shift();
      return [...newHistory, newState];
    });
    setHistoryStep((prev) => Math.min(prev + 1, 19));
  }, [historyStep]);

  const undo = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;
    if (!canvas || !ctx || historyStep < 0) return;

    if (historyStep > 0) {
      const newStep = historyStep - 1;
      ctx.putImageData(history[newStep], 0, 0);
      setHistoryStep(newStep);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      setHistoryStep(-1);
    }
  }, [history, historyStep]);

  const redo = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;
    if (!canvas || !ctx) return;

    if (historyStep < history.length - 1) {
      const newStep = historyStep + 1;
      ctx.putImageData(history[newStep], 0, 0);
      setHistoryStep(newStep);
    }
  }, [history, historyStep]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // UPGRADED RESOLUTION: 1200x900 for high-fidelity art
    canvas.width = 1200;
    canvas.height = 900;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (context) {
      context.lineCap = "round";
      context.lineJoin = "round";
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      contextRef.current = context;
    }
  }, []);

  // Handle clearing
  useEffect(() => {
    if (clearTrigger) {
      const context = contextRef.current;
      if (context && canvasRef.current) {
        context.fillStyle = "#ffffff";
        context.fillRect(
          0,
          0,
          canvasRef.current.width,
          canvasRef.current.height,
        );
        // Do not setState directly in effect to avoid cascading renders
        // The history is already logically reset by the clear action
        // We will reset the state refs silently or wrap in a microtask if absolutely needed
      }
    }
  }, [clearTrigger]);

  // BFS Flood Fill implementation
  const performFloodFill = useCallback(
    (startX: number, startY: number, colorHex: string) => {
      const canvas = canvasRef.current;
      const ctx = contextRef.current;
      if (!canvas || !ctx) return;

      const width = canvas.width;
      const height = canvas.height;

      // Get target color
      const tempDiv = document.createElement("div");
      tempDiv.style.color = colorHex;
      document.body.appendChild(tempDiv);
      const computedColor = window.getComputedStyle(tempDiv).color;
      document.body.removeChild(tempDiv);
      const match = computedColor.match(/\d+/g);
      if (!match) return;
      const [fr, fg, fb] = match.map(Number);
      const fa = 255;

      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;

      const getPixelIdx = (x: number, y: number) => (y * width + x) * 4;

      const startIdx = getPixelIdx(startX, startY);
      const sr = data[startIdx];
      const sg = data[startIdx + 1];
      const sb = data[startIdx + 2];
      const sa = data[startIdx + 3];

      if (sr === fr && sg === fg && sb === fb && sa === fa) return;

      // Anti-leak: Only fill if starting pixel is "light" (background)
      if (sr < 220 || sg < 220 || sb < 220) return;

      const queue: [number, number][] = [[startX, startY]];
      const visited = new Uint8Array(width * height);

      while (queue.length > 0) {
        const [x, y] = queue.shift()!;
        const idx = getPixelIdx(x, y);

        if (visited[y * width + x]) continue;
        visited[y * width + x] = 1;

        if (
          data[idx] === sr &&
          data[idx + 1] === sg &&
          data[idx + 2] === sb &&
          data[idx + 3] === sa
        ) {
          data[idx] = fr;
          data[idx + 1] = fg;
          data[idx + 2] = fb;
          data[idx + 3] = fa;

          if (x > 0) queue.push([x - 1, y]);
          if (x < width - 1) queue.push([x + 1, y]);
          if (y > 0) queue.push([x, y - 1]);
          if (y < height - 1) queue.push([x, y + 1]);
        }
      }

      ctx.putImageData(imageData, 0, 0);
      saveHistory();
    },
    [saveHistory],
  );

  const drawRemotePath = useCallback(
    (path: DrawPath) => {
      const context = contextRef.current;
      if (!context) return;

      if (path.tool === "bucket" && path.points.length > 0) {
        performFloodFill(
          Math.floor(path.points[0].x),
          Math.floor(path.points[0].y),
          path.color,
        );
        return;
      }

      if (path.points.length < 2) return;

      context.beginPath();
      context.strokeStyle = path.color;
      context.lineWidth = path.width;

      if (path.tool === "eraser") {
        context.strokeStyle = "#ffffff";
      }

      if (path.tool === "marker") {
        context.globalAlpha = 0.5;
      } else {
        context.globalAlpha = 1.0;
      }

      context.moveTo(path.points[0].x, path.points[0].y);
      for (let i = 1; i < path.points.length; i++) {
        context.lineTo(path.points[i].x, path.points[i].y);
      }
      context.stroke();
      context.globalAlpha = 1.0;
    },
    [performFloodFill],
  );

  useEffect(() => {
    if (remotePath && !isDrawer) {
      drawRemotePath(remotePath);
    }
  }, [remotePath, isDrawer, drawRemotePath]);

  const getPos = (e: React.MouseEvent | React.TouchEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();

    let clientX, clientY;
    if ("touches" in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawer) return;
    const pos = getPos(e);

    if (tool === "bucket") {
      performFloodFill(Math.floor(pos.x), Math.floor(pos.y), color);
      onDraw?.({
        points: [{ x: pos.x, y: pos.y }],
        color: color,
        width: 0,
        tool: "bucket",
      });
      return;
    }

    setIsDrawing(true);
    currentPath.current = [pos];
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !isDrawer || !contextRef.current || tool === "bucket")
      return;
    const pos = getPos(e);
    const context = contextRef.current;
    const lastPos = currentPath.current[currentPath.current.length - 1];

    context.beginPath();
    context.strokeStyle = tool === "eraser" ? "#ffffff" : color;
    context.lineWidth = brushSize;

    if (tool === "marker") {
      context.globalAlpha = 0.5;
    } else {
      context.globalAlpha = 1.0;
    }

    context.moveTo(lastPos.x, lastPos.y);
    context.lineTo(pos.x, pos.y);
    context.stroke();
    context.globalAlpha = 1.0;

    currentPath.current.push(pos);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (onDraw && currentPath.current.length > 0) {
      onDraw({
        points: currentPath.current,
        color: color,
        width: brushSize,
        tool: tool,
      });
    }
    currentPath.current = [];
    saveHistory();
  };

  return (
    <div className="flex flex-col gap-6 w-full h-full max-h-screen overflow-hidden">
      {/* ERGONOMIC CANVAS: 16:9 aspect to reduce vertical footprint and eliminate scrolling */}
      <div className="relative bg-white rounded-[2.5rem] border-8 border-white/5 overflow-hidden shadow-4xl cursor-crosshair aspect-video w-full max-h-[70vh]">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full h-full touch-none"
        />
        {!isDrawer && (
          <div className="absolute top-6 left-6 px-4 py-2 bg-nexus-dark/80 backdrop-blur-xl rounded-full border border-white/10 text-xs font-black text-nexus-cyan uppercase tracking-[0.2em] z-10 animate-pulse">
            INTERCEPTING SIGNAL...
          </div>
        )}
      </div>

      {isDrawer && (
        <div className="flex flex-col xl:flex-row items-center gap-8 p-8 bg-white/5 border border-white/10 rounded-[3rem] shadow-3xl backdrop-blur-2xl">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {[
              { id: "pencil", icon: "📝", title: "Pencil", size: 5 },
              { id: "marker", icon: "🖍️", title: "Marker", size: 25 },
              { id: "paintbrush", icon: "🖌️", title: "Brush", size: 15 },
              { id: "bucket", icon: "🪣", title: "Fill", size: 0 },
              { id: "eraser", icon: "🧹", title: "Eraser", size: 30 },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  const toolType = t.id as
                    | "pencil"
                    | "marker"
                    | "paintbrush"
                    | "eraser"
                    | "bucket";
                  setTool(toolType);
                  if (t.size > 0) setBrushSize(t.size);
                }}
                className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl transition-all ${
                  tool === t.id
                    ? "bg-nexus-cyan border-nexus-cyan text-black shadow-[0_0_20px_rgba(34,211,238,0.4)] scale-110"
                    : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                }`}
                title={t.title}
              >
                {t.icon}
              </button>
            ))}

            <div className="h-10 w-px bg-white/10 mx-2 hidden sm:block" />

            <div className="flex items-center gap-2">
              <button
                onClick={undo}
                disabled={historyStep < 0}
                className="w-12 h-12 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center hover:bg-white/10 disabled:opacity-20 transition-all"
                title="Undo"
              >
                ↩️
              </button>
              <button
                onClick={redo}
                disabled={historyStep >= history.length - 1}
                className="w-12 h-12 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center hover:bg-white/10 disabled:opacity-20 transition-all"
                title="Redo"
              >
                ↪️
              </button>
            </div>
          </div>

          <div className="flex-1 flex flex-col sm:flex-row items-center gap-8 w-full">
            <div className="flex items-center gap-4 w-full sm:w-auto">
              <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                Size
              </span>
              <input
                type="range"
                min="1"
                max="80"
                value={brushSize}
                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                className="flex-1 sm:w-32 h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer accent-nexus-cyan"
              />
              <span className="text-[10px] font-black text-nexus-cyan w-6">
                {brushSize}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <div className="relative group p-1 bg-white/10 rounded-xl">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-none"
                  title="Custom"
                />
              </div>

              {colors.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-9 h-9 rounded-full border-2 transition-all hover:scale-125 ${
                    color === c
                      ? "border-white scale-110 shadow-[0_0_15px_rgba(255,255,255,0.4)]"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <button
              onClick={() => {
                if (window.confirm("Purge all data on canvas?")) {
                  const ctx = contextRef.current;
                  if (ctx && canvasRef.current) {
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(
                      0,
                      0,
                      canvasRef.current.width,
                      canvasRef.current.height,
                    );
                    onDraw?.({
                      points: [],
                      color: "",
                      width: 0,
                      tool: "pencil",
                    });
                    setHistory([]);
                    setHistoryStep(-1);
                  }
                }
              }}
              className="px-8 py-4 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white text-xs font-black rounded-2xl border border-red-500/20 transition-all uppercase tracking-[0.2em] sm:ml-auto"
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
