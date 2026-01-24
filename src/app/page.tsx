"use client";

import { useEffect, useState } from "react";
import GameCard from "@/components/GameCard";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const [presence, setPresence] = useState({
    tictactoe: 0,
    hangman: 0,
    wordle: 0,
    connectfour: 0,
    battleships: 0,
    drawit: 0,
    ultimatettt: 0,
    chess: 0,
    pool: 0,
    telestrations: 0,
    matharena: 0,
    racing: 0,
    infiltrator: 0,
  });

  useEffect(() => {
    const channels = [
      { id: "global-presence:tictactoe", key: "tictactoe" },
      { id: "global-presence:hangman", key: "hangman" },
      { id: "wordle-global", key: "wordle" },
      { id: "global-presence:connectfour", key: "connectfour" },
      { id: "global-presence:battleships", key: "battleships" },
      { id: "global-presence:drawit", key: "drawit" },
      { id: "global-presence:ultimatetictactoe", key: "ultimatettt" },
      { id: "global-presence:chess", key: "chess" },
      { id: "pool-presence", key: "pool" },
      { id: "global-presence:telephone", key: "telestrations" },
      { id: "global-presence:matharena", key: "matharena" },
      { id: "global-presence:knowledge-racing", key: "racing" },
      { id: "global-presence:infiltrator", key: "infiltrator" },
    ];

    const activeChannels = channels.map((c) => {
      const channel = supabase.channel(c.id);
      channel
        .on("presence", { event: "sync" }, () => {
          const state = channel.presenceState();
          setPresence((prev) => ({
            ...prev,
            [c.key]: Object.keys(state).length,
          }));
        })
        .subscribe();
      return channel;
    });

    return () => {
      activeChannels.forEach((channel) => supabase.removeChannel(channel));
    };
  }, []);

  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-16 text-center">
        <h1 className="mb-4 bg-linear-to-r from-nexus-cyan via-nexus-blue to-nexus-violet bg-clip-text text-5xl font-extrabold text-transparent sm:text-6xl md:text-7xl animate-pulse-slow">
          Welcome to Tiny Universe Games
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-gray-400 sm:text-xl">
          Your portal to immersive web-based gaming experiences. Dive in and
          start playing instantly.
        </p>
      </div>

      <div className="mb-12">
        <h2 className="mb-8 text-3xl font-bold text-white border-b border-gray-800 pb-2">
          Learning Games
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <GameCard
            title="Math Arena"
            description="Master mathematics through epic turn-based combat! Choose your hero and solve problems to defeat your opponents."
            href="/games/math-arena"
            gradient="bg-linear-to-br from-indigo-500 via-purple-600 to-pink-500"
            image="/MathArenaIcon2.png"
            onlineCount={presence.matharena}
            instructionSlug="math-arena"
          />
          <GameCard
            title="Knowledge Racing"
            description="Race to victory by answering trivia questions! The faster you answer correctly, the faster you go."
            href="/games/knowledge-racing"
            gradient="bg-linear-to-br from-yellow-500 via-orange-500 to-red-600"
            image="/KnowledgeRacingIcon.png"
            onlineCount={presence.racing}
            instructionSlug="knowledge-racing"
          />
        </div>
      </div>

      <div className="mb-12">
        <h2 className="mb-8 text-3xl font-bold text-white border-b border-gray-800 pb-2">
          Minigames
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <GameCard
            title="Hangman"
            description="The classic word-guessing game. Save the stick figure by guessing the hidden word before it's too late!"
            href="/games/hangman"
            gradient="bg-linear-to-br from-orange-500 to-red-600"
            image="/HangmanRevampIcon.png"
            onlineCount={presence.hangman}
            instructionSlug="hangman"
          />

          <GameCard
            title="Tic-Tac-Toe"
            description="Play the classic 3x3 grid game against a smart CPU or challenge other players online in real-time."
            href="/games/tictactoe"
            gradient="bg-linear-to-br from-nexus-cyan to-nexus-blue"
            image="/TTTRevampIcon.png"
            onlineCount={presence.tictactoe}
            instructionSlug="tictactoe"
          />

          <GameCard
            title="Wordle"
            description="Solve the daily five-letter word in six tries. Climb the leaderboard and show off your vocabulary."
            href="/games/wordle"
            gradient="bg-linear-to-br from-green-500 to-emerald-700"
            image="/WordleIcon.png"
            onlineCount={presence.wordle}
            instructionSlug="wordle"
          />

          <GameCard
            title="Connect Four"
            description="Drop your discs and be the first to connect four! Play against a challenging CPU or battle online."
            href="/games/connectfour"
            gradient="bg-linear-to-br from-nexus-blue to-nexus-cyan"
            image="/ConnectFourIcon.png"
            onlineCount={presence.connectfour}
            instructionSlug="connect-four"
          />

          <GameCard
            title="Battleships"
            description="Command your fleet in a tactical battle of wits. Scan the grid and sink your opponent to rule the seas!"
            href="/games/battleships"
            gradient="bg-linear-to-br from-blue-700 to-indigo-900"
            image="/BattleshipsRevampIcon.png"
            onlineCount={presence.battleships}
            instructionSlug="battleships"
          />

          <GameCard
            title="Draw It"
            description="Unleash your inner artist! Create rooms, draw secret words, and see if your friends can guess them in real-time."
            href="/games/draw-it"
            gradient="bg-linear-to-br from-nexus-violet via-purple-600 to-nexus-blue"
            image="/DrawItIcon.png"
            onlineCount={presence.drawit}
            instructionSlug="draw-it"
          />

          <GameCard
            title="Telestrations"
            description="A hilarious chain of drawing and guessing. Write a prompt, draw it, and see how it evolves!"
            href="/games/telestrations"
            gradient="bg-linear-to-br from-nexus-cyan to-nexus-violet"
            image="/TelestrationsIcon.png"
            onlineCount={presence.telestrations}
            instructionSlug="telestrations"
          />

          <GameCard
            title="Infiltrator"
            description="A sci-fi social deduction game. Complete tasks, find the impostor, or sabotage the mission!"
            href="/games/infiltrator"
            gradient="bg-linear-to-br from-red-600 to-blue-900"
            image="/InfiltratorIcon.png"
            onlineCount={presence.infiltrator}
            isComingSoon={false}
            instructionSlug="infiltrator"
          />

          <GameCard
            title="Ultimate Tic-Tac-Toe"
            description="The 9x9 evolution of the classic. Conquer small boards to claim the galaxy! Strategic depth meets chaotic fun."
            href="/ultimate-tic-tac-toe"
            gradient="bg-linear-to-br from-nexus-blue to-nexus-violet"
            image="/UltimateTTT.png"
            onlineCount={presence.ultimatettt}
            instructionSlug="ultimate-ttt"
          />

          <GameCard
            title="Chess"
            description="The Battle of Kings. Master the ultimate game of strategy and foresight in a beautiful universe setting."
            href="/games/chess"
            gradient="bg-linear-to-br from-gray-700 via-slate-800 to-black"
            image="/ChessRevampIcon.png"
            onlineCount={presence.chess}
            instructionSlug="chess"
          />

          <GameCard
            title="8 Ball Pool"
            description="Master the angles and command the cloth. A realistic, high-fidelity billiards experience for the Tiny Universe."
            href="/games/pool"
            gradient="bg-linear-to-br from-green-600 via-green-800 to-emerald-950"
            image="/8BallPoolIcon.png"
            onlineCount={presence.pool}
            instructionSlug="pool"
          />
        </div>
      </div>
    </div>
  );
}
