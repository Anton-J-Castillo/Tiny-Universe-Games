"use client";

import { useState, useEffect, useCallback } from "react";
import { generateProblem, MathProblem } from "./MathProblemGenerator";
import { GameState } from "./MathArenaGame";
import Image from "next/image";
import "katex/dist/katex.min.css";
import { BlockMath } from "react-katex";

interface Props {
  gameState: GameState;
  onEndGame: (winner: "Player" | "Opponent") => void;
  onQuit: () => void;
  isOnline?: boolean;
  isHost?: boolean;
  rematchRequestedBy?: string | null;
  userId?: string;
  requestRematch?: () => void;
  acceptRematch?: () => void;
  declineRematch?: () => void;
  updateRoomState?: (state: Partial<MathArenaRoomState>) => Promise<void>;
  opponentName?: string;
}

interface MathArenaRoomState extends Record<string, unknown> {
  turn?: "host" | "guest";
  hostHp?: number;
  guestHp?: number;
  hostStamina?: number;
  guestStamina?: number;
  lastAction?: {
    type: "attack" | "rest";
    playerId: string;
    cost?: number;
    result: "hit" | "miss" | "rested";
    timestamp: number;
  } | null;
}

interface EntityStats {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
}

export default function CombatSystem({
  gameState,
  onEndGame,
  onQuit,
  isOnline,
  isHost,
  rematchRequestedBy,
  userId,
  requestRematch,
  acceptRematch,
  declineRematch,
  updateRoomState,
  opponentName = "Opponent",
}: Props) {
  const [player, setPlayer] = useState<EntityStats>({
    hp: gameState.playerHp,
    maxHp: gameState.playerMaxHp,
    stamina: gameState.playerStamina,
    maxStamina: 100,
  });

  const [opponent, setOpponent] = useState<EntityStats>({
    hp: gameState.opponentHp,
    maxHp: gameState.opponentMaxHp,
    stamina: gameState.opponentStamina,
    maxStamina: 100,
  });

  const [turn, setTurn] = useState<"Player" | "Opponent">(gameState.turn);
  const [currentProblem, setCurrentProblem] = useState<MathProblem | null>(
    null,
  );
  const [selectedCost, setSelectedCost] = useState<number | null>(null);
  const [message, setMessage] = useState("Your turn! Choose an attack.");
  const [animating, setAnimating] = useState<string | null>(null);

  // Sync state from props during render (avoids cascading render warning)
  const [prevHp, setPrevHp] = useState({
    player: gameState.playerHp,
    opponent: gameState.opponentHp,
  });
  if (
    gameState.playerHp !== prevHp.player ||
    gameState.opponentHp !== prevHp.opponent
  ) {
    setPrevHp({ player: gameState.playerHp, opponent: gameState.opponentHp });
    setPlayer((prev) => ({
      ...prev,
      hp: gameState.playerHp,
      stamina: gameState.playerStamina,
    }));
    setOpponent((prev) => ({
      ...prev,
      hp: gameState.opponentHp,
      stamina: gameState.opponentStamina,
    }));
    setTurn(gameState.turn);
  }

  // Handle Game Over in useEffect to avoid setState during render
  useEffect(() => {
    if (!gameState.isGameOver) {
      if (opponent.hp <= 0) {
        onEndGame("Player");
      } else if (player.hp <= 0) {
        onEndGame("Opponent");
      }
    }
  }, [player.hp, opponent.hp, gameState.isGameOver, onEndGame]);

  const startPlayerTurn = useCallback(() => {
    setTurn("Player");
    setPlayer((prev) => ({
      ...prev,
      stamina: Math.min(100, prev.stamina + 10),
    }));
    setMessage("Your turn! Choose an attack.");
  }, []);

  const broadcastAction = useCallback(
    async (
      type: "attack" | "rest",
      result: "hit" | "miss" | "rested",
      cost: number,
      newPlayerHp: number,
      newOpponentHp: number,
      newPlayerStam: number,
    ) => {
      if (!isOnline || !updateRoomState || !userId) return;

      const timestamp = Date.now();
      const updates: Partial<MathArenaRoomState> = {
        turn: isHost ? "guest" : "host",
        [isHost ? "hostHp" : "guestHp"]: newPlayerHp,
        [isHost ? "guestHp" : "hostHp"]: newOpponentHp,
        [isHost ? "hostStamina" : "guestStamina"]: newPlayerStam,
        // Passive stamina regen for the next player
        [isHost ? "guestStamina" : "hostStamina"]: Math.min(
          100,
          gameState.opponentStamina + 10,
        ),
        lastAction: {
          type,
          result,
          cost,
          playerId: userId,
          timestamp,
        },
      };

      await updateRoomState(updates);
    },
    [isOnline, updateRoomState, userId, isHost, gameState.opponentStamina],
  );

  const executeOpponentTurn = useCallback(() => {
    // Passive stamina regen for opponent
    setOpponent((prev) => ({
      ...prev,
      stamina: Math.min(100, prev.stamina + 10),
    }));

    const costs = [10, 25, 40];
    const affordableCosts = costs.filter((c) => c <= opponent.stamina);

    if (
      affordableCosts.length === 0 ||
      (opponent.hp < opponent.maxHp * 0.4 && Math.random() > 0.5)
    ) {
      // Opponent rests
      setMessage("Opponent is resting...");
      setOpponent((prev) => ({
        ...prev,
        stamina: Math.min(100, prev.stamina + 30),
        hp: Math.min(prev.maxHp, prev.hp + 10),
      }));
      setTimeout(() => {
        startPlayerTurn();
      }, 1500);
      return;
    }

    const cost =
      affordableCosts[Math.floor(Math.random() * affordableCosts.length)];

    setAnimating("opponent-attack");
    setMessage(
      `Opponent uses ${
        cost === 10
          ? "Quick Strike"
          : cost === 25
            ? "Power Strike"
            : "Ultimate Move"
      }!`,
    );

    setTimeout(() => {
      const damage =
        cost * (gameState.opponentCharacter === "Archer" ? 1.5 : 1);
      setPlayer((prev) => {
        const newHp = Math.max(0, prev.hp - damage);
        if (newHp === 0) onEndGame("Opponent");
        return { ...prev, hp: newHp };
      });
      setOpponent((prev) => ({
        ...prev,
        stamina: Math.max(0, prev.stamina - cost),
      }));
      startPlayerTurn();
      setAnimating(null);
    }, 1000);
  }, [
    opponent.stamina,
    opponent.hp,
    opponent.maxHp,
    gameState.opponentCharacter,
    onEndGame,
    startPlayerTurn,
  ]);

  // Handle Remote Actions (Animations/Messages)
  useEffect(() => {
    if (
      isOnline &&
      gameState.lastAction &&
      gameState.lastAction.playerId !== userId
    ) {
      const action = gameState.lastAction;
      // We only want to trigger this IF it's a new action
      // For simplicity, we can check the timestamp
      if (action.type === "attack") {
        setTimeout(() => {
          setAnimating("opponent-attack");
          setMessage(
            `Opponent used ${
              action.cost === 10
                ? "Quick Strike"
                : action.cost === 25
                  ? "Power Strike"
                  : "Ultimate Move"
            }! (${action.result.toUpperCase()})`,
          );
        }, 0);
        const timer = setTimeout(() => setAnimating(null), 1000);
        return () => clearTimeout(timer);
      } else if (action.type === "rest") {
        setTimeout(() => setMessage("Opponent is resting..."), 0);
      }
    }
  }, [isOnline, gameState.lastAction, userId]);

  useEffect(() => {
    if (turn === "Opponent" && !gameState.isGameOver && !isOnline) {
      const timer = setTimeout(() => {
        executeOpponentTurn();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [turn, gameState.isGameOver, executeOpponentTurn, isOnline]);

  const handleAttack = (staminaCost: number) => {
    if (player.stamina < staminaCost) {
      setMessage("Not enough stamina!");
      return;
    }
    const problem = generateProblem(gameState.grade, staminaCost);
    setCurrentProblem(problem);
    setSelectedCost(staminaCost);
    setMessage("Solve the problem to strike!");
  };

  const startOpponentTurn = useCallback(() => {
    setTurn("Opponent");
  }, []);

  const handleRest = async () => {
    setMessage("Resting... +30 Stamina, +10 HP");
    const newHp = Math.min(player.maxHp, player.hp + 10);
    const newStamina = Math.min(100, player.stamina + 30);

    setPlayer((prev) => ({
      ...prev,
      stamina: newStamina,
      hp: newHp,
    }));

    if (isOnline && updateRoomState) {
      await broadcastAction(
        "rest",
        "rested",
        0,
        newHp,
        opponent.hp,
        newStamina,
      );
    } else {
      setTimeout(() => {
        startOpponentTurn();
      }, 1000);
    }
  };

  const submitAnswer = async (answer: number) => {
    if (!currentProblem || !selectedCost) return;

    if (answer === currentProblem.answer) {
      // Correct!
      const damage =
        selectedCost * (gameState.character === "Archer" ? 1.5 : 1);
      const newOpponentHp = Math.max(0, opponent.hp - damage);
      const newPlayerStam = Math.max(0, player.stamina - selectedCost);

      setAnimating("player-attack");
      setMessage("CRITICAL HIT!");

      setOpponent((prev) => ({ ...prev, hp: newOpponentHp }));
      setPlayer((prev) => ({ ...prev, stamina: newPlayerStam }));

      if (isOnline) {
        await broadcastAction(
          "attack",
          "hit",
          selectedCost,
          player.hp,
          newOpponentHp,
          newPlayerStam,
        );
      }

      setTimeout(() => {
        if (!isOnline) startOpponentTurn();
        setCurrentProblem(null);
        setSelectedCost(null);
        setAnimating(null);
      }, 800);
    } else {
      // Wrong!
      const newPlayerStam = Math.max(0, player.stamina - selectedCost);
      setMessage("MISS! Incorrect answer.");
      setPlayer((prev) => ({ ...prev, stamina: newPlayerStam }));

      if (isOnline) {
        await broadcastAction(
          "attack",
          "miss",
          selectedCost,
          player.hp,
          opponent.hp,
          newPlayerStam,
        );
      }

      setTimeout(() => {
        if (!isOnline) startOpponentTurn();
        setCurrentProblem(null);
        setSelectedCost(null);
      }, 1500);
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-4 sm:py-8 px-4 h-full flex flex-col gap-6">
      {/* Header */}
      <div className="w-full flex flex-col sm:flex-row justify-between items-center bg-white/5 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/10 backdrop-blur-2xl gap-4 sm:gap-0">
        <button
          onClick={onQuit}
          className="text-gray-500 hover:text-white font-black uppercase text-[10px] sm:text-xs tracking-widest italic z-10 order-2 sm:order-0"
        >
          ← EXIT ARENA
        </button>

        <div className="flex flex-col items-center z-10 order-1 sm:order-0">
          <h2 className="text-xl sm:text-2xl font-black italic text-white uppercase tracking-tighter">
            MATH ARENA
          </h2>
          <div className="px-4 py-0.5 bg-nexus-cyan/10 border border-nexus-cyan/20 rounded-full text-[8px] font-black text-nexus-cyan uppercase tracking-widest mt-1">
            LVL: {gameState.grade}
          </div>
        </div>

        <div className="flex flex-col items-center sm:items-end gap-1 z-10 order-3 sm:order-0">
          <div className="text-white/40 font-black italic uppercase text-[8px] sm:text-xs">
            Phase: {turn === "Player" ? "Attack" : "Defend"}
          </div>
        </div>
      </div>

      {/* Battleground */}
      <div className="flex-1 grid md:grid-cols-2 gap-12 items-center mb-12 text-white">
        {/* Player */}
        <div
          className={`relative flex flex-col items-center transition-transform duration-300 ${
            animating === "player-attack" ? "translate-x-12" : ""
          }`}
        >
          <div className="w-full bg-neutral-900/50 p-6 rounded-3xl border border-neutral-800 backdrop-blur-sm">
            <div className="flex justify-between mb-2 font-bold">
              <span>YOU ({gameState.character})</span>
              <span
                className={
                  player.hp < player.maxHp * 0.3
                    ? "text-red-500 animate-pulse"
                    : ""
                }
              >
                {Math.ceil(player.hp)} HP
              </span>
            </div>
            <div className="h-4 bg-neutral-800 rounded-full overflow-hidden mb-4">
              <div
                className="h-full bg-linear-to-r from-emerald-500 to-green-600 transition-all duration-500"
                style={{ width: `${(player.hp / player.maxHp) * 100}%` }}
              />
            </div>
            <div className="flex justify-between mb-1 text-xs text-gray-500 font-bold">
              <span>STAMINA</span>
              <span>{player.stamina}/100</span>
            </div>
            <div className="h-2 bg-neutral-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-linear-to-r from-blue-500 to-indigo-600 transition-all duration-500"
                style={{ width: `${player.stamina}%` }}
              />
            </div>
          </div>
          <div className="mt-8 relative h-64 w-64 bg-neutral-900 rounded-full flex items-center justify-center border-4 border-neutral-800/30 overflow-hidden">
            <Image
              src={`/MathArena${gameState.character}.png`}
              width={192}
              height={192}
              className="w-48 h-48 object-contain drop-shadow-2xl"
              style={{ mixBlendMode: "screen" }}
              alt="Player"
            />
            {animating === "player-attack" && (
              <div className="absolute inset-0 bg-white/20 rounded-full animate-ping" />
            )}
          </div>
        </div>

        {/* Opponent */}
        <div
          className={`relative flex flex-col items-center transition-transform duration-300 ${
            animating === "opponent-attack" ? "-translate-x-12" : ""
          }`}
        >
          <div className="w-full bg-neutral-900/50 p-6 rounded-3xl border border-neutral-800 backdrop-blur-sm">
            <div className="flex justify-between mb-2 font-bold">
              <span className="uppercase tracking-tighter">
                {opponentName} ({gameState.opponentCharacter})
              </span>
              <span
                className={
                  opponent.hp < opponent.maxHp * 0.3
                    ? "text-red-500 animate-pulse"
                    : ""
                }
              >
                {Math.ceil(opponent.hp)} HP
              </span>
            </div>
            <div className="h-4 bg-neutral-800 rounded-full overflow-hidden mb-4">
              <div
                className="h-full bg-linear-to-r from-red-500 to-orange-600 transition-all duration-500"
                style={{ width: `${(opponent.hp / opponent.maxHp) * 100}%` }}
              />
            </div>
            <div className="flex justify-between mb-1 text-xs text-gray-500 font-bold">
              <span>STAMINA</span>
              <span>{opponent.stamina}/100</span>
            </div>
            <div className="h-2 bg-neutral-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-linear-to-r from-red-500/50 to-orange-600/50 transition-all duration-500"
                style={{ width: `${opponent.stamina}%` }}
              />
            </div>
          </div>
          <div className="mt-8 relative h-64 w-64 bg-neutral-900 rounded-full flex items-center justify-center border-4 border-neutral-800/30 overflow-hidden">
            <Image
              src={`/MathArena${gameState.opponentCharacter}.png`}
              width={192}
              height={192}
              className="w-48 h-48 object-contain drop-shadow-2xl grayscale"
              style={{ mixBlendMode: "screen" }}
              alt="Opponent"
            />
            {animating === "opponent-attack" && (
              <div className="absolute inset-0 bg-red-500/20 rounded-full animate-ping" />
            )}
          </div>
        </div>
      </div>

      {/* Message Area */}
      <div className="mb-8 text-center bg-slate-900/60 py-4 rounded-2xl border border-sky-500/20 backdrop-blur-md">
        <p className="text-2xl font-black italic uppercase tracking-widest animate-pulse text-sky-300">
          {message}
        </p>
      </div>

      {/* Interaction Area */}
      <div className="bg-neutral-900 p-8 rounded-t-[40px] border-t-2 border-neutral-800 shadow-2xl min-h-[300px] flex flex-col items-center justify-center">
        {gameState.isGameOver ? (
          <div className="text-center flex flex-col items-center gap-8">
            <h3 className="text-5xl sm:text-7xl font-black mb-2 text-white italic tracking-tighter">
              {gameState.winner === "Player" ? "VICTORY!" : "DEFEAT..."}
            </h3>

            <div className="flex flex-col sm:flex-row gap-4 w-full max-w-2xl justify-center">
              {isOnline ? (
                <>
                  {rematchRequestedBy && rematchRequestedBy !== userId ? (
                    <div className="flex flex-col gap-4 bg-nexus-cyan/10 p-6 rounded-2xl border border-nexus-cyan/20 w-full">
                      <p className="text-nexus-cyan font-black uppercase tracking-widest text-sm">
                        Opponent Requests Duel
                      </p>
                      <div className="flex gap-4">
                        <button
                          onClick={acceptRematch}
                          className="flex-1 px-8 py-3 bg-nexus-cyan text-black font-black italic rounded-xl hover:scale-105 active:scale-95 transition-all uppercase tracking-widest text-sm"
                        >
                          Accept
                        </button>
                        <button
                          onClick={declineRematch}
                          className="flex-1 px-8 py-3 bg-red-500/10 border border-red-500 text-red-500 font-black italic rounded-xl hover:bg-red-500/20 transition-all uppercase tracking-widest text-sm"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ) : rematchRequestedBy === userId ? (
                    <div className="px-12 py-5 bg-muted/20 text-muted-foreground font-black italic rounded-2xl animate-pulse uppercase tracking-widest text-lg sm:text-xl text-center border border-border/50 w-full">
                      Waiting for Rival...
                    </div>
                  ) : (
                    <button
                      onClick={requestRematch}
                      className="px-12 py-5 bg-nexus-purple text-white font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all shadow-xl"
                    >
                      REQUEST REMATCH
                    </button>
                  )}
                </>
              ) : (
                <button
                  onClick={() => window.location.reload()}
                  className="px-12 py-4 bg-nexus-cyan text-black font-black text-xl rounded-2xl hover:bg-white transition-all uppercase tracking-widest"
                >
                  BATTLE AGAIN
                </button>
              )}

              <button
                onClick={onQuit}
                className="px-12 py-4 bg-muted/10 border border-border text-foreground font-black text-xl rounded-2xl hover:bg-muted transition-all uppercase tracking-widest"
              >
                RETURN TO HUB
              </button>
            </div>
          </div>
        ) : turn === "Player" ? (
          !currentProblem ? (
            <div className="grid grid-cols-4 gap-4 w-full max-w-4xl text-white">
              <button
                onClick={() => handleAttack(10)}
                className="flex flex-col items-center p-6 bg-neutral-800 rounded-3xl border-2 border-transparent hover:border-indigo-500 transition-all group"
              >
                <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">
                  ⚔️
                </span>
                <span className="font-bold">Light Strike</span>
                <span className="text-xs text-gray-500">10 Stamina</span>
                <span className="text-[10px] text-indigo-400 mt-2">
                  Dmg: 10/15
                </span>
              </button>
              <button
                onClick={() => handleAttack(25)}
                className="flex flex-col items-center p-6 bg-neutral-800 rounded-3xl border-2 border-transparent hover:border-purple-500 transition-all group"
              >
                <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">
                  🔥
                </span>
                <span className="font-bold">Heavy Strike</span>
                <span className="text-xs text-gray-500">25 Stamina</span>
                <span className="text-[10px] text-purple-400 mt-2">
                  Dmg: 25/38
                </span>
              </button>
              <button
                onClick={() => handleAttack(45)}
                className="flex flex-col items-center p-6 bg-neutral-800 rounded-3xl border-2 border-transparent hover:border-red-500 transition-all group"
              >
                <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">
                  ⚡
                </span>
                <span className="font-bold">Omega Strike</span>
                <span className="text-xs text-gray-500">45 Stamina</span>
                <span className="text-[10px] text-red-400 mt-2">
                  Dmg: 45/68
                </span>
              </button>
              <button
                onClick={handleRest}
                className="flex flex-col items-center p-6 bg-neutral-800 rounded-3xl border-2 border-transparent hover:border-emerald-500 transition-all group"
              >
                <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">
                  🍵
                </span>
                <span className="font-bold">Rest</span>
                <span className="text-xs text-gray-500">+30 Stamina</span>
                <span className="text-[10px] text-emerald-400 mt-2">
                  +10 HP
                </span>
              </button>
            </div>
          ) : (
            <div className="w-full max-w-2xl text-center">
              <div className="text-2xl sm:text-4xl font-black mb-8 text-sky-400 leading-tight bg-slate-950/80 p-8 sm:p-12 rounded-[2.5rem] border-4 border-sky-500/30 shadow-[0_0_40px_rgba(14,165,233,0.3)] inline-block min-w-full overflow-hidden wrap-break-word whitespace-normal">
                <BlockMath math={currentProblem.question} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                {currentProblem.options.map((opt, i) => (
                  <button
                    key={i}
                    onClick={() => submitAnswer(opt)}
                    className="py-6 bg-neutral-800 hover:bg-neutral-700 rounded-2xl text-3xl font-bold transition-all border-2 border-neutral-700 hover:border-blue-500 text-white"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )
        ) : (
          <div className="flex flex-col items-center">
            <div className="w-12 h-12 border-4 border-red-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-red-500 font-bold">OPPONENT IS CHARGING...</p>
          </div>
        )}
      </div>
    </div>
  );
}
