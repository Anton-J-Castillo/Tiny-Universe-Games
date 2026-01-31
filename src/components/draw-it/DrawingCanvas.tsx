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
  tool: "marker" | "paintbrush" | "eraser" | "bucket";
  timestamp: number;
}

interface DrawingCanvasProps {
  isDrawer: boolean;
  onDraw?: (path: DrawPath) => void;
  onUndo?: (snapshot: string | null) => void;
  onRedo?: (snapshot: string | null) => void;
  onClear?: (snapshot: string | null) => void;
  remotePath?: DrawPath | null;
  clearTrigger?: number;
  undoTrigger?: number;
  redoTrigger?: number;
  onSnapshot?: (dataUrl: string) => void;
  remoteSnapshot?: string | null;
}

export default function DrawingCanvas({
  isDrawer,
  onDraw,
  onUndo,
  onRedo,
  onClear,
  remotePath,
  clearTrigger,
  undoTrigger,
  redoTrigger,
  onSnapshot,
  remoteSnapshot,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState("#000000");
  const [tool, setTool] = useState<
    "marker" | "paintbrush" | "eraser" | "bucket"
  >("marker");
  const [brushSize, setBrushSize] = useState(5);
  const currentPath = useRef<Point[]>([]);

  // History for undo/redo
  const MAX_HISTORY = 50;
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyStep, setHistoryStep] = useState(-1);
  const historyStepRef = useRef(-1);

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

  const getCompressedSnapshot = useCallback((): string => {
    const canvas = canvasRef.current;
    if (!canvas) return "";

    // Create temp canvas for compression
    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return "";

    // Downscale to 800x600 (Good balance of quality vs payload)
    tempCanvas.width = 800;
    tempCanvas.height = 600;

    // Draw resized image (Maintain transparency)
    tempCtx.drawImage(canvas, 0, 0, tempCanvas.width, tempCanvas.height);

    return tempCanvas.toDataURL("image/png");
  }, []);

  const saveHistory = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;
    if (!canvas || !ctx) return;

    const newState = ctx.getImageData(0, 0, canvas.width, canvas.height);

    setHistory((prev) => {
      // 1. Strictly discard redo stack (anything ahead of our current step)
      const currentStack = prev.slice(0, historyStepRef.current + 1);

      // 2. Add the new state
      const nextHistory = [...currentStack, newState];

      // 3. Handle capacity limits (MAX_HISTORY)
      // We always preserve history[0] as our blank state anchor
      if (nextHistory.length > MAX_HISTORY) {
        // Keep Blank (0), drop oldest "real" stroke (1), keep rest + new
        return [nextHistory[0], ...nextHistory.slice(2)];
      }
      return nextHistory;
    });

    // Determine next step (index in the new array)
    // If we were at limit, index stays at MAX_HISTORY - 1. Otherwise increment.
    const nextStep =
      historyStepRef.current < MAX_HISTORY - 1
        ? historyStepRef.current + 1
        : MAX_HISTORY - 1;

    historyStepRef.current = nextStep;
    setHistoryStep(nextStep);

    if (onSnapshot) {
      onSnapshot(getCompressedSnapshot());
    }
  }, [onSnapshot, getCompressedSnapshot]);

  const undo = useCallback((): string | null => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;

    // Safety check: ensure we have history and aren't at the start (index 0 is blank state)
    if (
      !canvas ||
      !ctx ||
      historyStepRef.current <= 0 ||
      !history[historyStepRef.current - 1]
    )
      return null;

    const newStep = historyStepRef.current - 1;
    ctx.putImageData(history[newStep], 0, 0);
    historyStepRef.current = newStep;
    setHistoryStep(newStep);

    const snapshot = getCompressedSnapshot();
    if (onSnapshot) {
      onSnapshot(snapshot);
    }
    return snapshot;
  }, [history, onSnapshot, getCompressedSnapshot]);

  const redo = useCallback((): string | null => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;
    if (!canvas || !ctx) return null;

    if (historyStepRef.current < history.length - 1) {
      const newStep = historyStepRef.current + 1;
      ctx.putImageData(history[newStep], 0, 0);
      historyStepRef.current = newStep;
      setHistoryStep(newStep);

      const snapshot = getCompressedSnapshot();
      if (onSnapshot) {
        onSnapshot(snapshot);
      }
      return snapshot;
    }
    return null;
  }, [history, onSnapshot, getCompressedSnapshot]);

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
      context.globalCompositeOperation = "source-over";
      context.globalAlpha = 1.0;
      contextRef.current = context;

      // INITIAL SNAPSHOT: Blank Canvas
      const blankState = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      );
      setHistory([blankState]);
      setHistoryStep(0);
      historyStepRef.current = 0;
    }
  }, []);

  // Handle remote sync triggers
  useEffect(() => {
    if (clearTrigger) {
      const context = contextRef.current;
      if (context && canvasRef.current) {
        context.globalAlpha = 1.0;
        context.globalCompositeOperation = "source-over";
        context.fillStyle = "#ffffff";
        context.fillRect(
          0,
          0,
          canvasRef.current.width,
          canvasRef.current.height,
        );
        // Use microtask to avoid "setState within effect" lint error
        queueMicrotask(() => {
          const freshCtx = contextRef.current;
          const freshCanvas = canvasRef.current;
          if (freshCtx && freshCanvas) {
            const blankState = freshCtx.getImageData(
              0,
              0,
              freshCanvas.width,
              freshCanvas.height,
            );
            setHistory([blankState]);
            setHistoryStep(0);
            historyStepRef.current = 0;
          }
        });
      }
    }
  }, [clearTrigger]);

  // Syncing refs to prevent effect recursion
  const undoRef = useRef(undo);
  const redoRef = useRef(redo);
  useEffect(() => {
    undoRef.current = undo;
  }, [undo]);
  useEffect(() => {
    redoRef.current = redo;
  }, [redo]);

  // SYNC: Handle undo trigger from remote (for viewers)
  const prevUndoTrigger = useRef(undoTrigger);
  useEffect(() => {
    if (!isDrawer && undoTrigger && undoTrigger !== prevUndoTrigger.current) {
      undoRef.current();
    }
    prevUndoTrigger.current = undoTrigger;
  }, [undoTrigger, isDrawer]);

  // SYNC: Handle redo trigger from remote (for viewers)
  const prevRedoTrigger = useRef(redoTrigger);
  useEffect(() => {
    if (!isDrawer && redoTrigger && redoTrigger !== prevRedoTrigger.current) {
      redoRef.current();
    }
    prevRedoTrigger.current = redoTrigger;
  }, [redoTrigger, isDrawer]);

  // SYNC: Render remote snapshot (the full canvas image sent by drawer on state repair)
  const lastRenderedSnapshot = useRef<string | null>(null);
  useEffect(() => {
    if (
      remoteSnapshot &&
      !isDrawer &&
      remoteSnapshot !== lastRenderedSnapshot.current
    ) {
      const canvas = canvasRef.current;
      const ctx = contextRef.current;
      if (!canvas || !ctx) return;

      lastRenderedSnapshot.current = remoteSnapshot;

      const img = new Image();
      img.onload = () => {
        // Render image
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // CRITICAL SYNC: Update history so subsequent undo actions work if they become drawer
        const newState = ctx.getImageData(0, 0, canvas.width, canvas.height);

        setHistory((prev) => {
          // If we have a blank state anchor, keep it. Otherwise use newState as anchor (rare)
          const anchor = prev[0] || newState;
          return [anchor, newState];
        });
        setHistoryStep(1);
        historyStepRef.current = 1;
      };
      img.src = remoteSnapshot;
    }
  }, [remoteSnapshot, isDrawer]);

  // DFS Flood Fill implementation (optimized with pop for O(1))
  const performFloodFill = useCallback(
    (startX: number, startY: number, colorHex: string): boolean => {
      const canvas = canvasRef.current;
      const ctx = contextRef.current;
      if (!canvas || !ctx) return false;

      const width = canvas.width;
      const height = canvas.height;

      // Get target color RGBA
      const tempDiv = document.createElement("div");
      tempDiv.style.color = colorHex;
      document.body.appendChild(tempDiv);
      const computedColor = window.getComputedStyle(tempDiv).color;
      document.body.removeChild(tempDiv);
      const match = computedColor.match(/\d+/g);
      if (!match) return false;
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

      // If starting pixel already matches target (within tight tolerance), skip to avoid infinite loops
      if (
        Math.abs(sr - fr) < 2 &&
        Math.abs(sg - fg) < 2 &&
        Math.abs(sb - fb) < 2 &&
        Math.abs(sa - fa) < 2
      ) {
        return false;
      }

      const stack: [number, number][] = [[startX, startY]];
      // 0 = Unvisited, 1 = Checked Not Painted, 2 = To Paint, 3 = Background/Checked
      const visited = new Uint8Array(width * height);

      let touchedTop = false;
      let touchedBottom = false;
      let touchedLeft = false;
      let touchedRight = false;

      while (stack.length > 0) {
        const coord = stack.pop()!;
        const x = coord[0];
        const y = coord[1];
        const pixelIndex = y * width + x;

        if (visited[pixelIndex] > 0) continue;

        const idx = pixelIndex * 4;

        if (
          // Use tighter tolerance to prevent leaks into background while still matching original color
          Math.abs(data[idx] - sr) < 10 &&
          Math.abs(data[idx + 1] - sg) < 10 &&
          Math.abs(data[idx + 2] - sb) < 10 &&
          Math.abs(data[idx + 3] - sa) < 10
        ) {
          visited[pixelIndex] = 2; // Mark as "To Paint"

          // Check boundaries
          if (x === 0) touchedLeft = true;
          if (x === width - 1) touchedRight = true;
          if (y === 0) touchedTop = true;
          if (y === height - 1) touchedBottom = true;

          // Abort if filling effectively the whole background (touches all 4 edges)
          if (touchedLeft && touchedRight && touchedTop && touchedBottom) {
            console.warn("Flood fill aborted: Touched all canvas boundaries.");
            return false;
          }

          if (x > 0) stack.push([x - 1, y]);
          if (x < width - 1) stack.push([x + 1, y]);
          if (y > 0) stack.push([x, y - 1]);
          if (y < height - 1) stack.push([x, y + 1]);
        } else {
          visited[pixelIndex] = 1; // Mark as "Checked"
        }
      }

      // Apply the fill
      for (let i = 0; i < width * height; i++) {
        if (visited[i] === 2) {
          const idx = i * 4;
          data[idx] = fr;
          data[idx + 1] = fg;
          data[idx + 2] = fb;
          data[idx + 3] = fa;
        }
      }

      ctx.putImageData(imageData, 0, 0);
      saveHistory();

      return true;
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

      context.globalAlpha = 1.0;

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
      // CLEAR SYNC: Ignore paths older than the current clear trigger
      if (clearTrigger && remotePath.timestamp < clearTrigger) return;

      drawRemotePath(remotePath);
      // SYNC HISTORY: Ensure guessers can also undo remote paths
      saveHistory();
    }
  }, [remotePath, isDrawer, drawRemotePath, saveHistory, clearTrigger]);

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
      const success = performFloodFill(
        Math.floor(pos.x),
        Math.floor(pos.y),
        color,
      );
      if (success) {
        onDraw?.({
          points: [{ x: pos.x, y: pos.y }],
          color: color,
          width: 0,
          tool: "bucket",
          timestamp: Date.now(),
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
    const context = contextRef.current;
    const lastPos = currentPath.current[currentPath.current.length - 1];

    context.beginPath();
    context.strokeStyle = tool === "eraser" ? "#ffffff" : color;
    context.lineWidth = brushSize;

    context.globalAlpha = 1.0;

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
        timestamp: Date.now(),
      });
    }
    currentPath.current = [];
    saveHistory();

    if (onSnapshot) {
      onSnapshot(getCompressedSnapshot());
    }
  };

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  return (
    <div className="flex flex-col gap-6 w-full h-full max-h-screen overflow-hidden relative">
      {showClearConfirm && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm rounded-[2.5rem]">
          <div className="bg-card border-4 border-kid-red rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl space-y-6">
            <h3 className="text-2xl font-black text-foreground uppercase">
              Clear Canvas?
            </h3>
            <p className="text-sm font-bold text-muted-foreground">
              This will permanently erase your masterpiece!
            </p>
            <div className="flex gap-4">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 py-3 bg-muted hover:bg-muted/80 rounded-xl text-foreground font-black uppercase tracking-widest transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const ctx = contextRef.current;
                  if (ctx && canvasRef.current) {
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(
                      0,
                      0,
                      canvasRef.current.width,
                      canvasRef.current.height,
                    );

                    // Capture a DEFINITIVE blank state for the new history
                    const blankState = ctx.getImageData(
                      0,
                      0,
                      canvasRef.current.width,
                      canvasRef.current.height,
                    );

                    onClear?.(getCompressedSnapshot());

                    // Reset to this fresh blank state
                    setHistory([blankState]);
                    setHistoryStep(0);
                    historyStepRef.current = 0;

                    if (onSnapshot) {
                      onSnapshot(getCompressedSnapshot());
                    }
                  }
                  setShowClearConfirm(false);
                }}
                className="flex-1 py-3 bg-kid-red hover:bg-red-600 rounded-xl text-white font-black uppercase tracking-widest transition-all"
              >
                Wipe It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESPONSIVE ERGONOMICS: 4:3 on mobile for more room, 16:9 on desktop to prevent scrolling */}
      <div className="relative bg-white rounded-[2.5rem] border-8 border-border overflow-hidden shadow-4xl cursor-crosshair aspect-4/3 sm:aspect-video w-full max-h-[calc(70vh+50px)]">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full h-full touch-none bg-white shadow-inner"
        />
      </div>

      {isDrawer && (
        <div className="flex flex-col xl:flex-row items-center gap-8 p-8 bg-card border-4 border-border rounded-[3rem] shadow-xl">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {[
              { id: "marker", icon: "🖍️", title: "Marker", size: 15 },
              { id: "paintbrush", icon: "🖌️", title: "Brush", size: 25 },
              { id: "bucket", icon: "🪣", title: "Fill", size: 0 },
              { id: "eraser", icon: "🧹", title: "Eraser", size: 30 },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  const toolType = t.id as
                    | "marker"
                    | "paintbrush"
                    | "eraser"
                    | "bucket";
                  setTool(toolType);
                  if (t.size > 0) setBrushSize(t.size);
                }}
                className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl transition-all ${
                  tool === t.id
                    ? "bg-kid-blue border-kid-blue text-white shadow-lg scale-110"
                    : "bg-muted border-border text-foreground hover:bg-muted/80"
                }`}
                title={t.title}
              >
                {t.icon}
              </button>
            ))}

            <div className="h-10 w-px bg-white/10 mx-2 hidden sm:block" />

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const snapshot = undo();
                  onUndo?.(snapshot);
                }}
                disabled={historyStep <= 0}
                className="w-12 h-12 rounded-xl border-2 border-border bg-card flex items-center justify-center hover:scale-105 disabled:opacity-20 transition-all shadow-sm"
                title="Undo"
              >
                ↩️
              </button>
              <button
                onClick={() => {
                  const snapshot = redo();
                  onRedo?.(snapshot);
                }}
                disabled={historyStep >= history.length - 1}
                className="w-12 h-12 rounded-xl border-2 border-border bg-card flex items-center justify-center hover:scale-105 disabled:opacity-20 transition-all shadow-sm"
                title="Redo"
              >
                ↪️
              </button>
            </div>
          </div>

          <div className="flex-1 flex flex-col sm:flex-row items-center gap-8 w-full">
            <div className="flex items-center gap-4 w-full sm:w-auto">
              <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                Size
              </span>
              <input
                type="range"
                min="1"
                max="80"
                value={brushSize}
                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                className="flex-1 sm:w-32 h-2 bg-muted rounded-full appearance-none cursor-pointer accent-kid-blue"
              />
              <span className="text-[10px] font-black text-kid-blue w-6">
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
              onClick={() => setShowClearConfirm(true)}
              className="px-8 py-4 bg-kid-red hover:bg-kid-red/90 text-white text-xs font-black rounded-2xl border-b-4 border-red-700 transition-all uppercase tracking-[0.2em] sm:ml-auto"
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
