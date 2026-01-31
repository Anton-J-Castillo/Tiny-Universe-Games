"use client";

import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/auth/AuthContext";
import { getPersistentGuestId } from "@/lib/multiplayer/identity";
import { Car } from "./CarModels";
import { generateQuestion, Question } from "./QuestionGenerator";
import Speedometer from "./Speedometer";
import RaceTrack from "./RaceTrack";
import { addCoins } from "./CarModels";

interface Racer {
  id: string;
  name: string;
  car: Car;
  position: number;
  lap: number;
  speed: number;
}

interface Props {
  mode: "cpu" | "versus" | "race";
  playerCar: Car;
  difficulty: "easy" | "normal" | "hard";
  onFinish: (placement: number, coinsEarned: number) => void;
  onQuit: () => void;
}

export default function RacingGame({
  mode,
  playerCar,
  difficulty,
  onFinish,
  onQuit,
}: Props) {
  const TOTAL_LAPS = 3;
  const TRACK_LENGTH = 1000;
  const QUESTION_INTERVAL = 4000; // 4 seconds per question

  const { user } = useAuth();
  const userId = useMemo(() => user?.id || getPersistentGuestId(), [user]);

  // Global Presence Tracking
  useEffect(() => {
    const channel = supabase.channel("global-presence:knowledge-racing", {
      config: { presence: { key: userId } },
    });

    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ online_at: new Date().toISOString() });
      }
    });

    return () => {
      channel.unsubscribe();
    };
  }, [userId]);

  const [racers, setRacers] = useState<Racer[]>(() => {
    const cpuCount = mode === "cpu" ? 3 : mode === "versus" ? 1 : 7;
    const initialRacers: Racer[] = [
      {
        id: "player",
        name: "You",
        car: playerCar,
        position: 0,
        lap: 0,
        speed: 0,
      },
    ];

    for (let i = 0; i < cpuCount; i++) {
      initialRacers.push({
        id: `cpu-${i}`,
        name: `Racer ${i + 1}`,
        car: playerCar,
        position: 0,
        lap: 0,
        speed: 0,
      });
    }

    return initialRacers;
  });
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [playerSpeed, setPlayerSpeed] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [countdown, setCountdown] = useState(3);

  // Countdown
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    } else if (countdown === 0 && !currentQuestion) {
      // Use a timeout to avoid setting state during render/effect immediately
      const timer = setTimeout(() => {
        setCurrentQuestion(generateQuestion());
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [countdown, currentQuestion]);

  // Generate new questions
  useEffect(() => {
    if (countdown > 0 || isFinished) return;

    const interval = setInterval(() => {
      setCurrentQuestion(generateQuestion());
      setSelectedAnswer(null);
    }, QUESTION_INTERVAL);

    return () => clearInterval(interval);
  }, [countdown, isFinished]);

  // Update racer positions
  useEffect(() => {
    if (countdown > 0 || isFinished) return;

    const interval = setInterval(() => {
      setRacers((prev) => {
        const newRacers = prev.map((racer) => {
          let newPosition = racer.position + racer.speed / 10;
          let newLap = racer.lap;

          // Check if completed lap
          if (newPosition >= TRACK_LENGTH) {
            newPosition = 0;
            newLap += 1;
          }

          // CPU logic
          if (racer.id !== "player") {
            // Difficulty based CPU speed
            let baseSpeed = 50;
            let variance = 50;

            if (difficulty === "easy") {
              baseSpeed = 30;
              variance = 30;
            } else if (difficulty === "hard") {
              baseSpeed = 80;
              variance = 50;
            }

            const cpuSpeed = baseSpeed + Math.random() * variance;
            return {
              ...racer,
              position: newPosition,
              lap: newLap,
              speed: cpuSpeed,
            };
          }

          return {
            ...racer,
            position: newPosition,
            lap: newLap,
            speed: playerSpeed,
          };
        });

        // Check if player finished within the position update to avoid cascading effect
        const player = newRacers.find((r) => r.id === "player");
        if (player && player.lap >= TOTAL_LAPS && !isFinished) {
          setIsFinished(true);

          // Calculate placement
          const sortedRacers = [...newRacers].sort((a, b) => {
            const aProgress = a.lap + a.position / TRACK_LENGTH;
            const bProgress = b.lap + b.position / TRACK_LENGTH;
            return bProgress - aProgress;
          });
          const placement =
            sortedRacers.findIndex((r) => r.id === "player") + 1;

          // Calculate coins
          const coinRewards = [100, 75, 50, 25, 25, 25, 25, 25];
          const coinsEarned = coinRewards[placement - 1] || 0;
          addCoins(coinsEarned);

          setTimeout(() => onFinish(placement, coinsEarned), 2000);
        }

        return newRacers;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [countdown, playerSpeed, isFinished, onFinish, difficulty]);

  const handleAnswer = (answer: string) => {
    setSelectedAnswer(answer);

    if (currentQuestion && answer === currentQuestion.answer) {
      // Correct answer - increase speed
      setPlayerSpeed((prev) => Math.min(prev + playerCar.acceleration, 150));
    } else {
      // Wrong answer - decrease speed
      setPlayerSpeed((prev) => Math.max(prev - 20, 0));
    }
  };

  const player = racers.find((r) => r.id === "player");
  const sortedRacers = [...racers].sort((a, b) => {
    const aProgress = a.lap + a.position / TRACK_LENGTH;
    const bProgress = b.lap + b.position / TRACK_LENGTH;
    return bProgress - aProgress;
  });
  const playerPosition = sortedRacers.findIndex((r) => r.id === "player") + 1;

  if (countdown > 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background">
        <div className="text-9xl font-black mb-8 animate-pulse text-foreground">
          {countdown}
        </div>
        <div className="text-2xl text-muted-foreground font-bold tracking-widest uppercase italic">
          Get Ready!
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={onQuit}
            className="text-muted-foreground hover:text-foreground transition-colors font-black uppercase tracking-widest text-xs"
          >
            ← Quit Race
          </button>
          <div className="text-xl font-bold uppercase tracking-widest flex items-center gap-2 text-foreground">
            <span className="italic">
              {mode === "cpu"
                ? "CPU BATTLE"
                : mode === "versus"
                  ? "VERSUS"
                  : "MULTIPLAYER RACE"}
            </span>
            {mode === "cpu" && (
              <span
                className={`text-xs px-2 py-0.5 rounded border ${
                  difficulty === "easy"
                    ? "bg-green-500/10 border-green-500 text-green-400"
                    : difficulty === "hard"
                      ? "bg-red-500/10 border-red-500 text-red-400"
                      : "bg-blue-500/10 border-blue-500 text-blue-400"
                }`}
              >
                {difficulty.toUpperCase()}
              </span>
            )}
          </div>
        </div>

        {/* Race Track */}
        <RaceTrack racers={racers} totalLaps={TOTAL_LAPS} playerId="player" />

        {/* Question Panel */}
        {currentQuestion && !isFinished && (
          <div className="mt-4 bg-card rounded-2xl border-2 border-border p-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5">
              <span className="text-6xl font-black italic tracking-tighter">
                KNOWLEDGE
              </span>
            </div>
            <div className="mb-4 relative z-10">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                  currentQuestion.subject === "math"
                    ? "bg-indigo-500"
                    : currentQuestion.subject === "english"
                      ? "bg-emerald-500"
                      : currentQuestion.subject === "history"
                        ? "bg-yellow-500 text-black"
                        : currentQuestion.subject === "science"
                          ? "bg-blue-500"
                          : currentQuestion.subject === "vocabulary"
                            ? "bg-rose-500"
                            : "bg-purple-500"
                }`}
              >
                {currentQuestion.subject.toUpperCase()}
              </span>
            </div>
            <h3 className="text-2xl font-bold mb-6 text-foreground relative z-10">
              {currentQuestion.question}
            </h3>
            <div className="grid grid-cols-2 gap-4 relative z-10">
              {currentQuestion.options.map((option, index) => {
                const isSelected = selectedAnswer === option;
                const isCorrect = option === currentQuestion.answer;
                const showResult = selectedAnswer !== null;

                return (
                  <button
                    key={index}
                    onClick={() => handleAnswer(option)}
                    disabled={selectedAnswer !== null}
                    className={`p-4 rounded-xl font-bold text-lg transition-all ${
                      showResult
                        ? isCorrect
                          ? "bg-green-600 border-2 border-green-400 text-white"
                          : isSelected
                            ? "bg-red-600 border-2 border-red-400 text-white"
                            : "bg-muted opacity-50 text-muted-foreground"
                        : "bg-muted hover:bg-muted/80 border-2 border-border text-foreground shadow-sm"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Speedometer */}
        {player && (
          <Speedometer
            speed={player.speed}
            position={playerPosition}
            totalPlayers={racers.length}
            lap={player.lap + 1}
            totalLaps={TOTAL_LAPS}
          />
        )}
      </div>
    </div>
  );
}
