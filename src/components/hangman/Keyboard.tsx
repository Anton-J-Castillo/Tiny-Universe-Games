const KEYS = [
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "g",
  "h",
  "i",
  "j",
  "k",
  "l",
  "m",
  "n",
  "o",
  "p",
  "q",
  "r",
  "s",
  "t",
  "u",
  "v",
  "w",
  "x",
  "y",
  "z",
];

type KeyboardProps = {
  activeLetters: string[];
  inactiveLetters: string[];
  addGuessedLetter: (letter: string) => void;
  disabled?: boolean;
};

export function Keyboard({
  activeLetters,
  inactiveLetters,
  addGuessedLetter,
  disabled = false,
}: KeyboardProps) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(40px,1fr))] gap-2 w-full max-w-[800px]">
      {KEYS.map((key) => {
        const isActive = activeLetters.includes(key);
        const isInactive = inactiveLetters.includes(key);
        return (
          <button
            onClick={() => addGuessedLetter(key)}
            className={`
              aspect-square text-xl font-bold uppercase rounded-md border-2 
              transition-all duration-200
              ${isActive ? "bg-nexus-blue border-nexus-blue text-white" : ""}
              ${
                isInactive
                  ? "opacity-30 cursor-not-allowed border-gray-500"
                  : ""
              }
              ${
                !isActive && !isInactive
                  ? "border-nexus-cyan text-nexus-cyan hover:bg-nexus-cyan/20 ring-0 hover:ring-2 hover:ring-nexus-cyan hover:-translate-y-1"
                  : ""
              }
            `}
            disabled={isInactive || isActive || disabled}
            key={key}
          >
            {key}
          </button>
        );
      })}
    </div>
  );
}
