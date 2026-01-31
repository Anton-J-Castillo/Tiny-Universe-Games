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
    imposter: 0,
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
      { id: "global-presence:imposter", key: "imposter" },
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
    <div className="container mx-auto px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-20 text-center">
        <h1 className="mb-6 bg-linear-to-r from-kid-red via-kid-yellow to-kid-blue bg-clip-text text-6xl font-black text-transparent sm:text-7xl md:text-8xl tracking-tight drop-shadow-sm">
          Tiny Universe Games
        </h1>
        <p className="mx-auto max-w-2xl text-xl font-bold text-muted-foreground sm:text-2xl">
          Super fun games for super cool kids! 🚀✨ Pick a game and start
          playing now!
        </p>
      </div>

      <div className="mb-16">
        <h2 className="mb-10 text-4xl font-black text-foreground inline-block border-b-8 border-kid-yellow pb-2">
          Learning Games 🧠
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <GameCard
            title="Math Arena"
            description="Master mathematics through epic turn-based combat! Choose your hero and solve problems to defeat your opponents."
            href="/games/math-arena"
            gradient="bg-kid-red"
            image="/MathArenaIcon2.png"
            onlineCount={presence.matharena}
            instructionSlug="math-arena"
          />
          <GameCard
            title="Knowledge Racing"
            description="Race to victory by answering trivia questions! The faster you answer correctly, the faster you go."
            href="/games/knowledge-racing"
            gradient="bg-kid-orange"
            image="/KnowledgeRacingIcon.png"
            onlineCount={presence.racing}
            instructionSlug="knowledge-racing"
          />
        </div>
      </div>

      <div className="mb-16">
        <h2 className="mb-10 text-4xl font-black text-foreground inline-block border-b-8 border-kid-blue pb-2">
          Fun Minigames 🎮
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <GameCard
            title="Hangman"
            description="The classic word-guessing game. Save the stick figure by guessing the hidden word before it's too late!"
            href="/games/hangman"
            gradient="bg-kid-yellow"
            image="/HangmanRevampIcon.png"
            onlineCount={presence.hangman}
            instructionSlug="hangman"
          />

          <GameCard
            title="Tic-Tac-Toe"
            description="Play the classic 3x3 grid game against a smart CPU or challenge other players online in real-time."
            href="/games/tictactoe"
            gradient="bg-kid-blue"
            image="/TTTRevampIcon.png"
            onlineCount={presence.tictactoe}
            instructionSlug="tictactoe"
          />

          <GameCard
            title="Wordle"
            description="Solve the daily five-letter word in six tries. Climb the leaderboard and show off your vocabulary."
            href="/games/wordle"
            gradient="bg-kid-green"
            image="/WordleIcon.png"
            onlineCount={presence.wordle}
            instructionSlug="wordle"
          />

          <GameCard
            title="Connect Four"
            description="Drop your discs and be the first to connect four! Play against a challenging CPU or battle online."
            href="/games/connectfour"
            gradient="bg-kid-purple"
            image="/ConnectFourIcon.png"
            onlineCount={presence.connectfour}
            instructionSlug="connect-four"
          />

          <GameCard
            title="Battleships"
            description="Command your fleet in a tactical battle of wits. Scan the grid and sink your opponent to rule the seas!"
            href="/games/battleships"
            gradient="bg-kid-blue"
            image="/BattleshipsRevampIcon.png"
            onlineCount={presence.battleships}
            instructionSlug="battleships"
          />

          <GameCard
            title="Draw It"
            description="Unleash your inner artist! Create rooms, draw secret words, and see if your friends can guess them in real-time."
            href="/games/draw-it"
            gradient="bg-kid-purple"
            image="/DrawItIcon.png"
            onlineCount={presence.drawit}
            instructionSlug="draw-it"
          />

          <GameCard
            title="Telestrations"
            description="A hilarious chain of drawing and guessing. Write a prompt, draw it, and see how it evolves!"
            href="/games/telestrations"
            gradient="bg-kid-orange"
            image="/TelestrationsIcon.png"
            onlineCount={presence.telestrations}
            instructionSlug="telestrations"
          />

          <GameCard
            title="Infiltrator"
            description="A sci-fi social deduction game. Complete tasks, find the impostor, or sabotage the mission!"
            href="/games/infiltrator"
            gradient="bg-kid-red"
            image="/InfiltratorIcon.png"
            onlineCount={presence.infiltrator}
            isComingSoon={false}
            instructionSlug="infiltrator"
          />

          <GameCard
            title="Imposter"
            description="One hint for the Imposter, one word for everyone else. Use clue associations to find the spy!"
            href="/games/imposter"
            gradient="bg-kid-orange"
            image="/ImposterGameIcon.png"
            onlineCount={presence.imposter}
            instructionSlug="imposter"
          />

          <GameCard
            title="Ultimate Tic-Tac-Toe"
            description="The 9x9 evolution of the classic. Conquer small boards to claim the galaxy! Strategic depth meets chaotic fun."
            href="/ultimate-tic-tac-toe"
            gradient="bg-kid-yellow"
            image="/UltimateTTT.png"
            onlineCount={presence.ultimatettt}
            instructionSlug="ultimate-ttt"
          />

          <GameCard
            title="Chess"
            description="The Battle of Kings. Master the ultimate game of strategy and foresight in a beautiful universe setting."
            href="/games/chess"
            gradient="bg-kid-green"
            image="/ChessRevampIcon.png"
            onlineCount={presence.chess}
            instructionSlug="chess"
          />

          <GameCard
            title="8 Ball Pool"
            description="Master the angles and command the cloth. A realistic, high-fidelity billiards experience for the Tiny Universe."
            href="/games/pool"
            gradient="bg-kid-blue"
            image="/8BallPoolIcon.png"
            onlineCount={presence.pool}
            instructionSlug="pool"
          />
        </div>
      </div>
    </div>
  );
}
