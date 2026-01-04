"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";

interface Point {
  x: number;
  y: number;
}

interface DrawPath {
  points: Point[];
  color: string;
  width: number;
  tool: "pencil" | "marker" | "eraser";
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
  const [tool, setTool] = useState<"pencil" | "marker" | "eraser">("pencil");
  const currentPath = useRef<Point[]>([]);

  const colors = [
    "#000000", // Black
    "#555555", // Dark Grey
    "#ff4444", // Red
    "#ffaa00", // Orange
    "#ffdd00", // Yellow
    "#22aa22", // Darker Green
    "#0099ff", // Darker Blue
    "#aa00ff", // Purple
    "#ff00ff", // Pink
  ];

  const getWidth = (t: string) => {
    switch (t) {
      case "pencil":
        return 2;
      case "marker":
        return 8;
      case "eraser":
        return 20;
      default:
        return 2;
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Use a fixed internal resolution for consistency across devices
    canvas.width = 800;
    canvas.height = 600;

    const context = canvas.getContext("2d");
    if (context) {
      context.lineCap = "round";
      context.lineJoin = "round";
      contextRef.current = context;
    }
  }, []);

  // Handle clearing
  useEffect(() => {
    if (clearTrigger) {
      const context = contextRef.current;
      if (context && canvasRef.current) {
        context.clearRect(
          0,
          0,
          canvasRef.current.width,
          canvasRef.current.height
        );
      }
    }
  }, [clearTrigger]);

  const drawRemotePath = useCallback((path: DrawPath) => {
    const context = contextRef.current;
    if (!context || path.points.length < 2) return;

    context.beginPath();
    context.strokeStyle = path.tool === "eraser" ? "#ffffff" : path.color;
    // Note: Since we are using a white background for the canvas container,
    // eraser should draw in white or clearRect. For simplicity here, white.
    if (path.tool === "eraser") {
      context.globalCompositeOperation = "destination-out";
    } else {
      context.globalCompositeOperation = "source-over";
    }

    context.lineWidth = path.width;
    context.moveTo(path.points[0].x, path.points[0].y);

    for (let i = 1; i < path.points.length; i++) {
      context.lineTo(path.points[i].x, path.points[i].y);
    }
    context.stroke();
    context.globalCompositeOperation = "source-over";
  }, []);

  useEffect(() => {
    if (remotePath && !isDrawer) {
      drawRemotePath(remotePath);
    }
  }, [remotePath, isDrawer, drawRemotePath]);

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawer) return;
    setIsDrawing(true);
    const pos = getPos(e);
    currentPath.current = [pos];
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !isDrawer || !contextRef.current) return;
    const pos = getPos(e);

    const context = contextRef.current;
    const lastPos = currentPath.current[currentPath.current.length - 1];

    context.beginPath();
    context.strokeStyle = tool === "eraser" ? "#ffffff" : color;

    if (tool === "eraser") {
      context.globalCompositeOperation = "destination-out";
    } else {
      context.globalCompositeOperation = "source-over";
    }

    context.lineWidth = getWidth(tool);
    context.moveTo(lastPos.x, lastPos.y);
    context.lineTo(pos.x, pos.y);
    context.stroke();
    context.globalCompositeOperation = "source-over";

    currentPath.current.push(pos);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (onDraw && currentPath.current.length > 0) {
      onDraw({
        points: currentPath.current,
        color: color,
        width: getWidth(tool),
        tool: tool,
      });
    }
    currentPath.current = [];
  };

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

    // Scale coordinates back to internal resolution (800x600)
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-4xl mx-auto">
      <div className="relative bg-white rounded-2xl border border-white/10 overflow-hidden shadow-2xl cursor-crosshair aspect-4/3">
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
          <div className="absolute top-4 left-4 px-3 py-1 bg-black/60 backdrop-blur-md rounded-full border border-white/10 text-[10px] font-bold text-gray-400 uppercase tracking-widest z-10">
            Viewing {isDrawer ? " (You Are Drawing)" : " (Opponent Drawing)"}
          </div>
        )}
      </div>

      {isDrawer && (
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white/5 border border-white/10 rounded-2xl shadow-xl">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTool("pencil")}
              className={`p-3 rounded-xl border transition-all ${
                tool === "pencil"
                  ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan"
                  : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
              }`}
              title="Pencil"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                />
              </svg>
            </button>
            <button
              onClick={() => setTool("marker")}
              className={`p-3 rounded-xl border transition-all ${
                tool === "marker"
                  ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan"
                  : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
              }`}
              title="Marker"
            >
              <div className="w-5 h-5 flex items-center justify-center">
                <div className="w-4 h-4 rounded-full bg-current" />
              </div>
            </button>
            <button
              onClick={() => setTool("eraser")}
              className={`p-3 rounded-xl border transition-all ${
                tool === "eraser"
                  ? "bg-red-500/20 border-red-500 text-red-500"
                  : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
              }`}
              title="Eraser"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {colors.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 active:scale-95 ${
                  color === c ? "border-white" : "border-transparent"
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <button
            onClick={() => {
              if (window.confirm("Clear drawing?")) {
                const context = contextRef.current;
                if (context && canvasRef.current) {
                  context.clearRect(
                    0,
                    0,
                    canvasRef.current.width,
                    canvasRef.current.height
                  );
                  onDraw?.({ points: [], color: "", width: 0, tool: "pencil" }); // Signal clear
                }
              }
            }}
            className="px-4 py-2 bg-white/5 hover:bg-red-500/10 hover:text-red-500 text-gray-400 text-xs font-black rounded-lg border border-white/10 hover:border-red-500/50 transition-all uppercase tracking-widest"
          >
            Clear Board
          </button>
        </div>
      )}
    </div>
  );
}
