"use client";

interface Props {
  onSelectMode: (mode: "cpu" | "versus" | "race") => void;
  onShop: () => void;
  onBack: () => void;
}

export default function ModeSelection({ onSelectMode, onShop, onBack }: Props) {
  return (
    <div className="max-w-5xl mx-auto py-12 px-4">
      <button
        onClick={onBack}
        className="mb-8 text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2 font-black uppercase tracking-widest text-xs"
      >
        ← Back to Hub
      </button>

      <h2 className="text-3xl sm:text-5xl font-black text-center mb-4 uppercase italic tracking-tighter text-foreground">
        KNOWLEDGE RACING
      </h2>
      <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto font-medium">
        Answer trivia questions to accelerate your car! The faster you answer
        correctly, the faster you go. Race to the finish line!
      </p>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        {/* CPU Battle */}
        <button
          onClick={() => onSelectMode("cpu")}
          className="group bg-card rounded-3xl overflow-hidden border-2 border-border hover:border-indigo-500 transition-all duration-300 p-8 text-left shadow-lg"
        >
          <div className="text-6xl mb-4">🤖</div>
          <h3 className="text-3xl font-bold mb-2 group-hover:text-indigo-400 transition-colors text-foreground">
            CPU BATTLE
          </h3>
          <p className="text-muted-foreground mb-4">
            Race against AI opponents. Perfect your skills and earn coins!
          </p>
          <div className="flex gap-2">
            <span className="bg-indigo-500 text-white text-xs font-bold px-2 py-1 rounded">
              SINGLE PLAYER
            </span>
            <span className="bg-muted text-xs font-bold px-2 py-1 rounded text-muted-foreground">
              EARN COINS
            </span>
          </div>
        </button>

        {/* Online Versus */}
        <button
          onClick={() => onSelectMode("versus")}
          className="group bg-card rounded-3xl overflow-hidden border-2 border-border hover:border-emerald-500 transition-all duration-300 p-8 text-left shadow-lg"
        >
          <div className="text-6xl mb-4">⚔️</div>
          <h3 className="text-3xl font-bold mb-2 group-hover:text-emerald-400 transition-colors text-foreground">
            VERSUS
          </h3>
          <p className="text-muted-foreground mb-4">
            1v1 real-time race against another player. Prove your knowledge!
          </p>
          <div className="flex gap-2">
            <span className="bg-emerald-500 text-white text-xs font-bold px-2 py-1 rounded">
              1v1 ONLINE
            </span>
            <span className="bg-muted text-xs font-bold px-2 py-1 rounded text-muted-foreground">
              COMPETITIVE
            </span>
          </div>
        </button>

        {/* Online Race */}
        <button
          onClick={() => onSelectMode("race")}
          className="group bg-card rounded-3xl overflow-hidden border-2 border-border hover:border-yellow-500 transition-all duration-300 p-8 text-left md:col-span-2 shadow-lg"
        >
          <div className="text-6xl mb-4">🏁</div>
          <h3 className="text-3xl font-bold mb-2 group-hover:text-yellow-600 dark:group-hover:text-yellow-400 transition-colors text-foreground">
            MULTIPLAYER RACE
          </h3>
          <p className="text-muted-foreground mb-4">
            Race against up to 8 players simultaneously. Chaos and glory await!
          </p>
          <div className="flex gap-2">
            <span className="bg-yellow-500 text-black text-xs font-bold px-2 py-1 rounded">
              UP TO 8 PLAYERS
            </span>
            <span className="bg-muted text-xs font-bold px-2 py-1 rounded text-muted-foreground">
              ONLINE
            </span>
            <span className="bg-muted text-xs font-bold px-2 py-1 rounded text-muted-foreground">
              EARN COINS
            </span>
          </div>
        </button>
      </div>

      {/* Shop Button */}
      <div className="text-center">
        <button
          onClick={onShop}
          className="bg-linear-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 text-black px-8 py-4 rounded-xl font-bold text-xl transition-colors inline-flex items-center gap-3"
        >
          <span>🏪</span>
          <span>CAR SHOP</span>
        </button>
      </div>
    </div>
  );
}
