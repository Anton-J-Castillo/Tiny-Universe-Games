"use client";

interface Props {
  onSelect: (difficulty: "easy" | "normal" | "hard") => void;
  onBack: () => void;
}

export default function DifficultySelection({ onSelect, onBack }: Props) {
  const difficulties = [
    {
      id: "easy",
      name: "Easy",
      description: "CPU racers are slower. Perfect for beginners!",
      speed: "30-60 MPH",
      color: "border-green-500 hover:bg-green-500/10",
      textColor: "text-green-400",
    },
    {
      id: "normal",
      name: "Normal",
      description: "A balanced challenge for experienced racers.",
      speed: "50-100 MPH",
      color: "border-blue-500 hover:bg-blue-500/10",
      textColor: "text-blue-400",
    },
    {
      id: "hard",
      name: "Hard",
      description: "Intense competition. CPU racers are very fast!",
      speed: "80-130 MPH",
      color: "border-red-500 hover:bg-red-500/10",
      textColor: "text-red-400",
    },
  ] as const;

  return (
    <div className="max-w-4xl mx-auto py-12 px-4">
      <button
        onClick={onBack}
        className="mb-8 text-gray-400 hover:text-white transition-colors flex items-center gap-2"
      >
        ← Back
      </button>

      <h2 className="text-4xl font-black text-center mb-12 italic tracking-tight">
        SELECT DIFFICULTY
      </h2>

      <div className="grid md:grid-cols-3 gap-6">
        {difficulties.map((diff) => (
          <button
            key={diff.id}
            onClick={() => onSelect(diff.id)}
            className={`flex flex-col text-left p-8 rounded-3xl border-2 bg-neutral-900 transition-all duration-300 transform hover:-translate-y-2 ${diff.color}`}
          >
            <div className={`text-3xl font-black mb-4 ${diff.textColor}`}>
              {diff.name}
            </div>
            <p className="text-gray-400 text-sm mb-6 flex-grow">
              {diff.description}
            </p>
            <div className="text-xs font-bold uppercase tracking-widest text-gray-500">
              CPU Speed Range
            </div>
            <div className="text-xl font-bold">{diff.speed}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
