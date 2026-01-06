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
};

export default function InstructionsPage({
  params,
}: {
  params: { slug: string };
}) {
  const router = useRouter();
  const slug = params.slug;
  const data = INSTRUCTIONS_DATA[slug];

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
    <div className="min-h-screen bg-[#0a0a0a] text-white p-6 md:p-12 font-sans selection:bg-cyan-500/30">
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
    </div>
  );
}
