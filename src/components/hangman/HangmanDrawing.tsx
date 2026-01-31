type HangmanDrawingProps = {
  numberOfGuesses: number;
};

const HEAD = (
  <div
    key="head"
    className="absolute top-[50px] right-[-30px] h-[50px] w-[50px] rounded-full border-10 border-foreground"
  />
);

const BODY = (
  <div
    key="body"
    className="absolute top-[100px] right-0 h-[100px] w-[10px] bg-foreground"
  />
);

const RIGHT_ARM = (
  <div
    key="right-arm"
    className="absolute top-[150px] right-[-100px] h-[10px] w-[100px] origin-bottom-left -rotate-30 bg-foreground"
  />
);

const LEFT_ARM = (
  <div
    key="left-arm"
    className="absolute top-[150px] right-[10px] h-[10px] w-[100px] origin-bottom-right rotate-30 bg-foreground"
  />
);

const RIGHT_LEG = (
  <div
    key="right-leg"
    className="absolute top-[200px] right-[-90px] h-[10px] w-[100px] origin-bottom-left rotate-60 bg-foreground"
  />
);

const LEFT_LEG = (
  <div
    key="left-leg"
    className="absolute top-[200px] right-0 h-[10px] w-[100px] origin-bottom-right -rotate-60 bg-foreground"
  />
);

const BODY_PARTS = [HEAD, BODY, RIGHT_ARM, LEFT_ARM, RIGHT_LEG, LEFT_LEG];

export function HangmanDrawing({ numberOfGuesses }: HangmanDrawingProps) {
  return (
    <div className="relative">
      {/* Gallows */}
      <div className="h-[50px] w-[10px] bg-foreground absolute top-0 right-0" />
      <div className="h-[10px] w-[200px] bg-foreground ml-[120px]" />
      <div className="h-[400px] w-[10px] bg-foreground ml-[120px]" />
      <div className="h-[10px] w-[250px] bg-foreground" />

      {/* Body Parts Container - Positioned relative to the noose */}
      <div className="absolute top-0 right-0 h-full w-full">
        {BODY_PARTS.slice(0, numberOfGuesses)}
      </div>
    </div>
  );
}
