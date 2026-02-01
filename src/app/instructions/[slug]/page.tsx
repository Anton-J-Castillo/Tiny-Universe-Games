"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

// --- INSTRUCTIONS DATA REGISTRY ---
const INSTRUCTIONS_DATA: Record<
  string,
  {
    title: string;
    description: string;
    rules: string[];
    controls: string[];
    tips?: string[];
    roles?: {
      name: string;
      description: string;
      ability?: string;
      passive?: string;
      tips?: string;
      type: "good" | "evil" | "neutral";
    }[];
    icon: string;
  }
> = {
  infiltrator: {
    title: "Infiltrator",
    icon: "🕵️",
    description:
      "A social deduction game inspired by Jackbox's Push the Button. Complete tasks to identify the imposters among you!",
    rules: [
      "Players are secretly assigned as Crew or Imposters",
      "Complete mini-game tasks during the Task Phase",
      "Imposters receive slightly different prompts than Crew",
      "Discuss suspicious behavior during Discussion Phase",
      "During Lights Out, imposters can eliminate one player",
      "Vote to eject suspected imposters",
      "Crew wins by finding all imposters, Imposters win by reaching equal numbers",
    ],
    controls: [
      "Complete your assigned task before time runs out",
      "Pay attention to other players' results",
      "Look for subtle differences that reveal imposters",
      "Vote wisely during the voting phase",
    ],
    tips: [
      "Imposters get different prompts - look for answers that don't quite fit",
      "Don't reveal your task prompt during discussion",
      "Watch for players who seem confused about their task",
      "Crew should work together to spot patterns",
    ],
    roles: [
      {
        name: "Jester",
        description: "A chaotic wildcard who wants to be ejected.",
        ability: "None (Passive Playstyle)",
        passive:
          "Fool's Gambit: If you are voted out during a meeting, you win instantly and everyone else loses.",
        tips: "Act suspicious enough to get votes, but not so obvious that people ignore you. Fake tasks poorly or accuse random players.",
        type: "neutral",
      },
      {
        name: "Infiltrator",
        description: "The primary antagonist. Eliminate the crew.",
        ability:
          "Sabotage / Kill: Trigger map-wide crises or eliminate crew members during Lights Out.",
        passive:
          "Vent Access: Can move quickly through the ventilation system (not yet implemented).",
        tips: "Use Sabotages to split up groups. fake tasks convincingly. Don't be seen near bodies.",
        type: "evil",
      },
      {
        name: "Assassin",
        description: "A specialized killer with a high-stakes weapon.",
        ability:
          "Assassinate: Perform one unstoppable kill that bypasses Doctor protection. Only has one use.",
        passive:
          "Cold Blooded: Your kills are cleaner but you lack other utility.",
        tips: "Save your kill for high-value targets like the Seer or Doctor. Don't waste it on a random crewmate.",
        type: "evil",
      },
      {
        name: "Witch",
        description: "A disruptor who can block abilities.",
        ability:
          "Hex: Curse a player to block their ability usage for the current phase.",
        passive: "Insight: You know who the other evil players are.",
        tips: "Hex the Seer during meetings to prevent them from sharing info, or the Doctor to ensure a kill succeeds.",
        type: "evil",
      },
      {
        name: "Crew",
        description: "The backbone of the ship.",
        ability: "None",
        passive:
          "Task Master: Win by completing all tasks or finding the imposters.",
        tips: "Stick together in groups. Watch for players faking tasks. Report bodies immediately.",
        type: "good",
      },
      {
        name: "Seer",
        description: "The information gatherer.",
        ability:
          "Scan: Reveal the role of one player per phase. Results are private to you.",
        passive: "High Value: You are a priority target for Assassins.",
        tips: "Don't reveal yourself too early. Share information only when you have a solid lead.",
        type: "good",
      },
      {
        name: "Doctor",
        description: "The protector of life.",
        ability:
          "Shield: Protect one player from death per phase. Cannot protect yourself.",
        passive: "Medic: You can see if a player is under protection.",
        tips: "Protect confirmed Crew or the Seer. Rotate your protection to keep the Imposters guessing.",
        type: "good",
      },
      {
        name: "Sheriff",
        description: "The vigilant enforcer.",
        ability:
          "Execute: Kill a suspected imposter. If you kill a Crew member, you die instead.",
        passive: "Vigilante: Your vote counts as double (not yet implemented).",
        tips: "Only shoot if you are 100% sure. Losing a Sheriff is a huge blow to the Crew.",
        type: "good",
      },
      {
        name: "Detective",
        description: "The investigator.",
        ability:
          "Track: See detailed movement logs during the Lights Out phase.",
        passive: "Investigator: You notice things others miss.",
        tips: "Watch for players moving between impossible locations. Catch them in a lie.",
        type: "good",
      },
      {
        name: "Shaman",
        description: "The medium between worlds.",
        ability: "Bond: Link your soul with another player.",
        passive:
          "Medium: If your bonded target dies, you know immediately. If you die, you can send one final message from the grave.",
        tips: "Bond with quiet players to keep tabs on them. Use your final message to reveal the killer.",
        type: "good",
      },
    ],
  },
  "draw-it": {
    title: "Draw It",
    icon: "🎨",
    description:
      "A fast-paced drawing and guessing game. Draw the word and watch others try to guess what you're creating!",
    rules: [
      "Players take turns being the drawer",
      "The drawer receives a secret word to illustrate",
      "Other players try to guess the word by typing in chat",
      "First correct guess earns the most points",
      "Points decrease as time passes",
      "Round ends when everyone guesses or time runs out",
    ],
    controls: [
      "Use the drawing tools to illustrate your word",
      "Type your guess in the chat box",
      "All guesses are visible to everyone for fun moments",
      "Adjust brush size with the slider",
    ],
    tips: [
      "Start with basic shapes to give early hints",
      "Don't write letters or numbers",
      "Watch the timer - quick guesses earn more points",
      "Use the flood fill tool for faster coloring",
    ],
  },
  telestrations: {
    title: "Telestrations",
    icon: "📝",
    description:
      "The hilarious game of telephone meets Pictionary! Draw what you see, guess what you see, and watch the chaos unfold.",
    rules: [
      "Each player starts with a unique word prompt",
      "Alternate between drawing and guessing",
      "Draw what the previous player wrote",
      "Guess what the previous player drew",
      "After all rounds, view the complete chain of drawings and guesses",
      "See how your original word transformed!",
    ],
    controls: [
      "Draw your interpretation using the canvas tools",
      "Type your guess for the drawing you see",
      "Submit when ready or wait for the timer",
      "Review the full chain at the end",
    ],
    tips: [
      "Keep drawings simple and clear",
      "Focus on key details that identify the word",
      "Don't overthink your guesses",
      "The funnier the misinterpretations, the better!",
    ],
  },
  pool: {
    title: "8 Ball Pool",
    description:
      "The classic parlor game. Use geometry and skill to sink your balls before the 8-ball.",
    rules: [
      "The first ball sunk determines your group: Solids (1-7) or Stripes (9-15).",
      "You must sink all balls in your group before attempting the 8-Ball.",
      "Sinking the 8-Ball early results in an instant loss.",
      "Sinking the Cue Ball (Scratch) gives the opponent ball-in-hand.",
    ],
    controls: [
      "Drag anywhere to aim.",
      "Drag the Power Slider to adjust shot strength.",
      "Release to Shoot.",
      "Click the Cube icon for Undo/Redo (Training Mode only).",
    ],
    icon: "🎱",
  },
  "ultimate-ttt": {
    title: "Ultimate Tic Tac Toe",
    icon: "❌",
    description:
      "A strategic 9x9 version of the classic game. Win small boards to conquer the big board!",
    rules: [
      "The board consists of 9 smaller 3x3 grids.",
      "Your move in a small grid determines which grid your opponent must play in next.",
      "Win a small grid to put your mark on the big board.",
      "Win three small grids in a row on the big board to win the game.",
      "If you are sent to a grid that is already full or won, you can play anywhere.",
    ],
    controls: [
      "Click on any valid square to place your mark.",
      "Watch the highlighted grid to see where you can move.",
      "The active player's HUD shows whose turn it is.",
    ],
    tips: [
      "Try to send your opponent to grids where they have no strategic advantage.",
      "Winning a small grid is good, but don't give away a big board win in return.",
      "Control the center small grid if possible, as it connects to many win lines.",
    ],
  },
  hangman: {
    title: "Hangman",
    icon: "😵",
    description:
      "Guess the hidden word letter by letter before your chances run out!",
    rules: [
      "A secret word is chosen at random.",
      "Guess one letter at a time.",
      "Each wrong guess draws a part of the hangman.",
      "You lose if the hangman is fully drawn (6 wrong guesses).",
      "Correct guesses reveal the letter's position in the word.",
    ],
    controls: [
      "Click letters on the virtual keyboard.",
      "Use your physical keyboard to type guesses.",
    ],
  },
  tictactoe: {
    title: "Tic-Tac-Toe",
    icon: "⭕",
    description: "The classic strategy game. Get three in a row to win!",
    rules: [
      "Play on a 3x3 grid.",
      "X goes first, then O.",
      "Get three of your marks in a row (horizontal, vertical, or diagonal).",
      "If all squares are filled without a winner, it's a draw.",
    ],
    controls: ["Click on any empty square to place your mark."],
  },
  wordle: {
    title: "Wordle",
    icon: "🟩",
    description: "Guess the 5-letter word in six attempts.",
    rules: [
      "Each guess must be a valid 5-letter word.",
      "Green tiles mean the letter is in the word and in the correct spot.",
      "Yellow tiles mean the letter is in the word but in the wrong spot.",
      "Grey tiles mean the letter is not in the word at all.",
    ],
    controls: [
      "Type letters using your keyboard.",
      "Press Enter to submit your guess.",
      "Use Backspace to delete letters.",
    ],
  },
  "connect-four": {
    title: "Connect Four",
    icon: "🔴",
    description: "Connect four of your discs in a row to win the game!",
    rules: [
      "Players take turns dropping colored discs into a suspended grid.",
      "The first to connect four of their discs in a row wins.",
      "Connections can be horizontal, vertical, or diagonal.",
    ],
    controls: ["Click on the column where you want to drop your disc."],
  },
  battleships: {
    title: "Battleships",
    icon: "🚢",
    description: "Tactical naval combat. Find and sink your opponent's fleet!",
    rules: [
      "Arrange your ships on the grid secretly.",
      "Take turns 'firing' at your opponent's grid coordinates.",
      "A 'hit' is recorded if you strike an opponent's ship.",
      "Sink all opponent ships to win the game.",
    ],
    controls: [
      "During setup, click to place ships and rotate them.",
      "During battle, click coordinates to fire.",
    ],
  },
  chess: {
    title: "Chess",
    icon: "♟️",
    description:
      "The ultimate game of strategy. Protect your King and checkmate your opponent!",
    rules: [
      "Each piece has its own unique movement pattern.",
      "Win by putting the opponent's King into 'Checkmate'.",
      "If neither side can move, it's a stalemate (draw).",
    ],
    controls: [
      "Click a piece to see valid moves.",
      "Click a highlighted square to move the piece.",
    ],
  },
  "math-arena": {
    title: "Math Arena",
    icon: "⚔️",
    description:
      "Enter the arena and use the power of mathematics to defeat your foes. Master everything from simple addition to complex calculus!",
    rules: [
      "Choose your grade level: K to College+.",
      "Select your hero: Warrior (High HP) or Archer (High Damage).",
      "Attack by solving math problems. Higher stamina moves have harder problems!",
      "Passive Regen: You gain 10 stamina at the start of every turn.",
      "Rest: Use your turn to recover 30 stamina and 10 HP.",
      "Win by reducing the opponent's HP to zero.",
    ],
    controls: [
      "Click on an attack to generate a math problem.",
      "Select the correct answer from the options to strike!",
      "Click 'Rest' to skip your attack and regain resources.",
    ],
    tips: [
      "Choose the difficulty that matches your current skill for the best experience.",
      "Archers are glass cannons—strike hard and fast!",
      "Don't forget to use 'Rest' if you're low on HP or stamina.",
    ],
  },
  imposter: {
    title: "Imposter",
    icon: "🎭",
    description:
      "A social deduction game of secrets and clues. Find the imposter before they guess the secret word!",
    rules: [
      "CITIZENS receive a secret word. The IMPOSTER receives a related HINT.",
      "Players take turns giving a ONE-WORD clue about their word.",
      "After everyone speaks, discuss and VOTE to eject the suspected imposter.",
      "If the CITIZENS eject the imposter, the imposter has one final chance to GUESS the secret word.",
      "CITIZENS win if the imposter is ejected and fails their guess. IMPOSTER wins by avoiding ejection or guessing the word.",
    ],
    controls: [
      "Type your one-word clue and transmit it.",
      "During voting, click on a player's card to cast your vote.",
      "As the imposter, type your final guess if you are caught.",
    ],
    tips: [
      "Citizens: Give clues that are specific enough to prove you know the word, but vague enough to confuse the imposter.",
      "Imposter: Listen carefully to other clues to narrow down what the secret word might be.",
      "Don't lead with the word itself—that makes it too easy for the imposter!",
    ],
  },
  "knowledge-racing": {
    title: "Knowledge Racing",
    icon: "🏎️",
    description:
      "A high-speed trivia racing game. Answer questions correctly to accelerate your car and cross the finish line first!",
    rules: [
      "Answer trivia questions across 5 subjects: Math, English, History, Science, and General Knowledge.",
      "Correct answers increase your speed and acceleration.",
      "Wrong answers cause your car to slow down significantly.",
      "Complete 3 laps to finish the race.",
      "Earn coins based on your final placement (1st: 100, 2nd: 75, 3rd: 50, etc.).",
    ],
    controls: [
      "Click on the correct answer from the 4 options provided.",
      "Enter the Shop to buy faster cars with your earned coins.",
      "Select your car before starting a race (only owned cars are selectable).",
    ],
    tips: [
      "Speed is key—don't spend too long on a single question, but avoid guessing randomly.",
      "Save up for 'Champion' car—it has the highest top speed and acceleration.",
      "Pay attention to the color-coded subject tags to know what kind of question is coming.",
    ],
  },
};

export default function InstructionsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const router = useRouter();
  const { slug } = React.use(params);
  const data = INSTRUCTIONS_DATA[slug];

  const [selectedRole, setSelectedRole] = React.useState<{
    name: string;
    description: string;
    ability?: string;
    passive?: string;
    tips?: string;
    type: "good" | "evil" | "neutral";
  } | null>(null);

  if (!data) {
    return (
      <div className="min-h-screen bg-neutral-950 flex flex-col items-center justify-center text-white">
        <h1 className="text-4xl font-bold mb-4">404 - Game Not Found</h1>
        <button
          onClick={() => router.push("/")}
          className="px-6 py-3 bg-white/10 rounded-full hover:bg-white/20 transition"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-6 md:p-12 font-sans selection:bg-cyan-500/30 relative">
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Header */}
        <div className="space-y-6">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors uppercase tracking-widest text-xs font-bold group"
          >
            <div className="p-2 rounded-full bg-white/5 group-hover:bg-white/10">
              <ArrowLeft size={16} />
            </div>
            Back to Game
          </button>

          <div className="flex items-center gap-6">
            <div className="text-6xl md:text-8xl select-none animate-in zoom-in duration-500">
              {data.icon}
            </div>
            <div className="space-y-2">
              <h1 className="text-5xl md:text-7xl font-black italic tracking-tighter uppercase bg-linear-to-br from-white to-gray-500 bg-clip-text text-transparent">
                {data.title}
              </h1>
              <p className="text-xl text-gray-400 max-w-2xl font-light leading-relaxed">
                {data.description}
              </p>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Roles (Infiltrator Specific) */}
          {data.roles && (
            <div className="md:col-span-2 bg-white/5 rounded-3xl p-8 border border-white/10 backdrop-blur-sm">
              <h2 className="text-2xl font-black uppercase tracking-tight mb-6 flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-nexus-blue flex items-center justify-center text-black text-sm">
                  👥
                </span>
                Classified Roles
              </h2>
              <p className="text-gray-400 text-sm mb-6 ml-11 -mt-4 italic">
                Click any role card for detailed intel.
              </p>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.roles.map((role, i) => (
                  <button
                    onClick={() => setSelectedRole(role)}
                    key={i}
                    className={`p-4 rounded-xl border text-left transition-all hover:scale-105 active:scale-95 ${
                      role.type === "evil"
                        ? "bg-red-500/10 border-red-500/20 hover:bg-red-500/20"
                        : role.type === "neutral"
                          ? "bg-purple-500/10 border-purple-500/20 hover:bg-purple-500/20"
                          : "bg-blue-500/10 border-blue-500/20 hover:bg-blue-500/20"
                    }`}
                  >
                    <h3
                      className={`font-black uppercase tracking-widest text-sm mb-1 ${
                        role.type === "evil"
                          ? "text-red-400"
                          : role.type === "neutral"
                            ? "text-purple-400"
                            : "text-blue-400"
                      }`}
                    >
                      {role.name}
                    </h3>
                    <p className="text-xs text-gray-400 font-medium leading-relaxed">
                      {role.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Rules */}
          <div className="bg-white/5 rounded-3xl p-8 border border-white/10 backdrop-blur-sm">
            <h2 className="text-2xl font-black uppercase tracking-tight mb-6 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-cyan-500 flex items-center justify-center text-black text-sm">
                !
              </span>
              Rules of Play
            </h2>
            <ul className="space-y-4">
              {data.rules.map((rule, i) => (
                <li key={i} className="flex gap-4 items-start text-gray-300">
                  <span className="font-mono text-cyan-500/50 pt-1">
                    0{i + 1}
                  </span>
                  <span className="leading-relaxed">{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Controls */}
          <div className="bg-white/5 rounded-3xl p-8 border border-white/10 backdrop-blur-sm">
            <h2 className="text-2xl font-black uppercase tracking-tight mb-6 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-purple-500 flex items-center justify-center text-black text-sm">
                🎮
              </span>
              Controls
            </h2>
            <ul className="space-y-4">
              {data.controls.map((ctrl, i) => (
                <li key={i} className="flex gap-4 items-start text-gray-300">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-2.5 shrink-0" />
                  <span className="leading-relaxed">{ctrl}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {data.tips && (
          <div className="bg-linear-to-r from-yellow-500/10 to-orange-500/10 rounded-3xl p-8 border border-yellow-500/20">
            <h2 className="text-xl font-bold uppercase tracking-widest text-yellow-500 mb-4">
              Pro Tips
            </h2>
            <ul className="grid md:grid-cols-2 gap-4">
              {data.tips.map((tip, i) => (
                <li key={i} className="text-yellow-200/80 flex gap-2">
                  <span>★</span> {tip}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Role Definiton Modal */}
      {selectedRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div
            onClick={() => setSelectedRole(null)}
            className="absolute inset-0 z-0"
          />
          <div
            className={`relative z-10 w-full max-w-lg bg-[#0a0a0a] border rounded-[2rem] p-8 shadow-2xl animate-in zoom-in-95 duration-200 ${
              selectedRole.type === "evil"
                ? "border-red-500/30 shadow-red-900/20"
                : selectedRole.type === "neutral"
                  ? "border-purple-500/30 shadow-purple-900/20"
                  : "border-blue-500/30 shadow-blue-900/20"
            }`}
          >
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3
                  className={`text-3xl font-black uppercase italic tracking-tighter ${
                    selectedRole.type === "evil"
                      ? "text-red-500"
                      : selectedRole.type === "neutral"
                        ? "text-purple-500"
                        : "text-blue-500"
                  }`}
                >
                  {selectedRole.name}
                </h3>
                <span
                  className={`text-xs font-bold uppercase tracking-widest px-2 py-1 rounded border ${
                    selectedRole.type === "evil"
                      ? "bg-red-500/10 border-red-500/30 text-red-400"
                      : selectedRole.type === "neutral"
                        ? "bg-purple-500/10 border-purple-500/30 text-purple-400"
                        : "bg-blue-500/10 border-blue-500/30 text-blue-400"
                  }`}
                >
                  {selectedRole.type}
                </span>
              </div>
              <button
                onClick={() => setSelectedRole(null)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6">
              <div>
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">
                  Description
                </h4>
                <p className="text-lg text-white font-medium">
                  {selectedRole.description}
                </p>
              </div>

              {selectedRole.ability && (
                <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                  <h4 className="text-xs font-bold text-nexus-blue uppercase tracking-widest mb-1">
                    Active Ability
                  </h4>
                  <p className="text-gray-300">{selectedRole.ability}</p>
                </div>
              )}

              {selectedRole.passive && (
                <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                  <h4 className="text-xs font-bold text-emerald-500 uppercase tracking-widest mb-1">
                    Passive Effect
                  </h4>
                  <p className="text-gray-300">{selectedRole.passive}</p>
                </div>
              )}

              {selectedRole.tips && (
                <div>
                  <h4 className="text-xs font-bold text-yellow-500 uppercase tracking-widest mb-2">
                    Combat Tips
                  </h4>
                  <p className="text-sm text-gray-400 italic">
                    “{selectedRole.tips}”
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
