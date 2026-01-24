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
  onUndo?: () => void;
  onRedo?: () => void;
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
      return [...newHistory, newState];
    });
    setHistoryStep((prev) => prev + 1);
  }, [historyStep]);

  const undo = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;
    if (!canvas || !ctx) return;

    if (historyStep > 0) {
      const newStep = historyStep - 1;
      ctx.putImageData(history[newStep], 0, 0);
      setHistoryStep(newStep);
    } else if (historyStep === 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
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

    // Use a fixed internal resolution for consistency across devices
    canvas.width = 800;
    canvas.height = 600;

    const context = canvas.getContext("2d");
    if (context) {
      context.lineCap = "round";
      context.lineJoin = "round";
      // Fill background white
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
      }
    }
  }, [clearTrigger]);

  const drawRemotePath = useCallback((path: DrawPath) => {
    const context = contextRef.current;
    if (!context || path.points.length < 2) return;

    context.beginPath();
    context.strokeStyle = path.tool === "eraser" ? "rgba(0,0,0,1)" : path.color;
    // ... Using destination-out for eraser effect instead of white lines
    if (path.tool === "eraser") {
      context.globalCompositeOperation = "destination-out";
    } else {
      context.globalCompositeOperation = "source-over";
    }

    context.lineWidth = path.width;

    // Tool specific rendering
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

    // Reset global state
    context.globalAlpha = 1.0;
    context.globalCompositeOperation = "source-over";
  }, []);

  useEffect(() => {
    if (remotePath && !isDrawer) {
      drawRemotePath(remotePath);
    }
  }, [remotePath, isDrawer, drawRemotePath]);

  // Robust BFS Flood Fill
  const performFloodFill = (
    startX: number,
    startY: number,
    colorHex: string,
  ) => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;
    if (!canvas || !ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Get fill color rgba
    const tempDiv = document.createElement("div");
    tempDiv.style.color = colorHex;
    document.body.appendChild(tempDiv);
    const computedColor = window.getComputedStyle(tempDiv).color;
    document.body.removeChild(tempDiv);
    const match = computedColor.match(/\d+/g);
    if (!match) return;
    const [fr, fg, fb] = match.map(Number);
    const fa = 255; // Full alpha

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    const getPixel = (x: number, y: number) => {
      const idx = (y * width + x) * 4;
      return [data[idx], data[idx + 1], data[idx + 2], data[idx + 3]];
    };

    const startColor = getPixel(startX, startY);
    // Avoid infinite loop if color is same
    if (
      startColor[0] === fr &&
      startColor[1] === fg &&
      startColor[2] === fb &&
      startColor[3] === fa
    )
      return;

    const colorMatch = (x: number, y: number) => {
      const idx = (y * width + x) * 4;
      return (
        data[idx] === startColor[0] &&
        data[idx + 1] === startColor[1] &&
        data[idx + 2] === startColor[2] &&
        data[idx + 3] === startColor[3]
      );
    };

    const setPixel = (x: number, y: number) => {
      const idx = (y * width + x) * 4;
      data[idx] = fr;
      data[idx + 1] = fg;
      data[idx + 2] = fb;
      data[idx + 3] = fa;
    };

    const queue = [[startX, startY]];

    while (queue.length > 0) {
      const [cx, cy] = queue.shift()!;
      if (!colorMatch(cx, cy)) continue;

      // Find left extent
      let lx = cx;
      while (lx > 0 && colorMatch(lx - 1, cy)) {
        lx--;
      }

      // Find right extent
      let rx = cx;
      while (rx < width - 1 && colorMatch(rx + 1, cy)) {
        rx++;
      }

      for (let x = lx; x <= rx; x++) {
        setPixel(x, cy);
        if (cy > 0 && colorMatch(x, cy - 1)) queue.push([x, cy - 1]);
        if (cy < height - 1 && colorMatch(x, cy + 1)) queue.push([x, cy + 1]);
      }
    }

    ctx.putImageData(imageData, 0, 0);
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawer) return;
    const pos = getPos(e);

    if (tool === "bucket") {
      performFloodFill(Math.floor(pos.x), Math.floor(pos.y), color);
      // We should also notify onDraw of a fill event if possible,
      // but DrawPath structure is points based.
      // For now, bucket is local-only or we need to extend protocol.
      // Extending protocol for "fill" action:
      if (onDraw) {
        onDraw({
          points: [{ x: pos.x, y: pos.y }],
          color: color,
          width: 0,
          tool: "bucket",
        });
      }
      return;
    }

    setIsDrawing(true);
    currentPath.current = [pos];
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !isDrawer || !contextRef.current || tool === "bucket")
      return;
    const pos = getPos(e);
    // ... existing draw logic ...
    const context = contextRef.current;
    const lastPos = currentPath.current[currentPath.current.length - 1];

    context.beginPath();
    context.strokeStyle = tool === "eraser" ? "#ffffff" : color;

    if (tool === "eraser") {
      context.globalCompositeOperation = "source-over"; // eraser uses white on white background now
      context.strokeStyle = "#ffffff";
    } else {
      context.globalCompositeOperation = "source-over";
    }

    if (tool === "marker") {
      context.globalAlpha = 0.5;
    } else {
      context.globalAlpha = 1.0;
    }

    context.lineWidth = brushSize;
    context.moveTo(lastPos.x, lastPos.y);
    context.lineTo(pos.x, pos.y);
    context.stroke();

    context.globalAlpha = 1.0;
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
        width: brushSize,
        tool: tool,
      });
    }
    currentPath.current = [];
    saveHistory();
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
    <div className="flex flex-col gap-4 w-full max-w-7xl mx-auto h-full px-2">
      {/* Canvas Container */}
      <div className="relative bg-white rounded-2xl border border-white/10 overflow-hidden shadow-2xl cursor-crosshair aspect-video md:aspect-2/1 lg:aspect-[2.4/1] min-h-[400px]">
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
            Viewing Opponent
          </div>
        )}
      </div>

      {isDrawer && (
        <div className="flex flex-col md:flex-row items-center gap-6 p-6 bg-white/5 border border-white/10 rounded-3xl shadow-xl backdrop-blur-md">
          {/* Main Controls Group */}
          <div className="flex items-center gap-4 border-r border-white/10 pr-6">
            {/* Tools */}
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
                📝
              </button>
              <button
                onClick={() => {
                  setTool("marker");
                  setBrushSize(20);
                }}
                className={`p-3 rounded-xl border transition-all ${
                  tool === "marker"
                    ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan"
                    : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                }`}
                title="Highlighter"
              >
                🖍️
              </button>
              <button
                onClick={() => {
                  setTool("paintbrush");
                  setBrushSize(15);
                }}
                className={`p-3 rounded-xl border transition-all ${
                  tool === "paintbrush"
                    ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan"
                    : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                }`}
                title="Paintbrush"
              >
                🖌️
              </button>
              <button
                onClick={() => setTool("bucket")}
                className={`p-3 rounded-xl border transition-all ${
                  tool === "bucket"
                    ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan"
                    : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                }`}
                title="Paint Bucket"
              >
                🪣
              </button>
              <button
                onClick={() => setTool("eraser")}
                className={`p-3 rounded-xl border transition-all ${
                  tool === "eraser"
                    ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan"
                    : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                }`}
                title="Eraser"
              >
                🧹
              </button>
            </div>

            {/* Undo/Redo */}
            <div className="flex items-center gap-2 border-l border-white/10 pl-4">
              <button
                onClick={undo}
                disabled={historyStep < 0}
                className="p-3 rounded-xl border border-white/10 bg-white/5 text-gray-400 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                title="Undo"
              >
                ↩️
              </button>
              <button
                onClick={redo}
                disabled={historyStep >= history.length - 1}
                className="p-3 rounded-xl border border-white/10 bg-white/5 text-gray-400 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                title="Redo"
              >
                ↪️
              </button>
            </div>

            {/* Size Slider */}
            <div className="flex items-center gap-3 border-l border-white/10 pl-4">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">
                Size
              </span>
              <input
                type="range"
                min="1"
                max="50"
                value={brushSize}
                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                className="w-24 h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-nexus-cyan"
              />
            </div>
          </div>

          {/* Color & Actions Group */}
          <div className="flex flex-1 items-center justify-between w-full">
            <div className="flex flex-wrap items-center gap-2">
              {/* Color Picker */}
              <div className="relative group mr-1">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-10 h-10 rounded-lg bg-black/40 border border-white/10 cursor-pointer p-0.5"
                  title="Choose Custom Color"
                />
              </div>

              {colors.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-125 active:scale-95 ${
                    color === c
                      ? "border-white scale-110 shadow-[0_0_15px_rgba(255,255,255,0.3)]"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <button
              onClick={() => {
                if (window.confirm("Clear entire canvas?")) {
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
                  }
                }
              }}
              className="px-6 py-3 bg-red-500/10 hover:bg-red-500 hover:text-white text-red-500 text-[10px] font-black rounded-xl border border-red-500/20 transition-all uppercase tracking-widest"
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
