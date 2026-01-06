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
  tool: "pencil" | "marker" | "eraser" | "bucket";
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
  const [tool, setTool] = useState<"pencil" | "marker" | "eraser" | "bucket">(
    "pencil"
  );
  const [brushSize, setBrushSize] = useState(5);
  const currentPath = useRef<Point[]>([]);

  // History for undo/redo
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyStep, setHistoryStep] = useState(-1);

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

  // Robust BFS Flood Fill
  const performFloodFill = (
    startX: number,
    startY: number,
    colorHex: string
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
      context.globalCompositeOperation = "destination-out";
    } else {
      context.globalCompositeOperation = "source-over";
    }

    context.lineWidth = brushSize; // Use dynamic size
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
    <div className="flex flex-col gap-4 w-full max-w-4xl mx-auto">
      {/* Canvas Container */}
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
            Viewing Opponent
          </div>
        )}
      </div>

      {isDrawer && (
        <div className="flex flex-col gap-4 p-4 bg-white/5 border border-white/10 rounded-2xl shadow-xl">
          <div className="flex items-center justify-between">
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
                onClick={() => setTool("marker")}
                className={`p-3 rounded-xl border transition-all ${
                  tool === "marker"
                    ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan"
                    : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                }`}
                title="Marker"
              >
                🖊️
              </button>
              <button
                onClick={() => setTool("bucket")}
                className={`p-3 rounded-xl border transition-all ${
                  tool === "bucket"
                    ? "bg-nexus-cyan/20 border-nexus-cyan text-nexus-cyan"
                    : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                }`}
                title="Fill"
              >
                🪣
              </button>
            </div>

            {/* Undo/Redo */}
            <div className="flex items-center gap-2 border-l border-white/10 pl-4 ml-2">
              <button
                onClick={undo}
                disabled={historyStep < 0}
                className="p-3 rounded-xl border border-white/10 bg-white/5 text-gray-400 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                title="Undo (Ctrl+Z)"
              >
                ↩️
              </button>
              <button
                onClick={redo}
                disabled={historyStep >= history.length - 1}
                className="p-3 rounded-xl border border-white/10 bg-white/5 text-gray-400 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                title="Redo (Ctrl+Y)"
              >
                ↪️
              </button>
            </div>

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

            {/* Size Slider */}
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-bold text-gray-400 uppercase">
                Size
              </span>
              <input
                type="range"
                min="1"
                max="50"
                value={brushSize}
                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                className="w-32 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Clear */}
            <button
              onClick={() => {
                if (window.confirm("Clear drawing?")) {
                  const ctx = contextRef.current;
                  if (ctx && canvasRef.current) {
                    ctx.clearRect(
                      0,
                      0,
                      canvasRef.current.width,
                      canvasRef.current.height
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
              className="px-4 py-2 bg-white/5 hover:bg-red-500/10 hover:text-red-500 text-gray-400 text-xs font-black rounded-lg border border-white/10 hover:border-red-500/50 transition-all uppercase tracking-widest"
            >
              Clear
            </button>
          </div>

          {/* Colors */}
          <div className="flex flex-wrap items-center gap-2">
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
        </div>
      )}
    </div>
  );
}
