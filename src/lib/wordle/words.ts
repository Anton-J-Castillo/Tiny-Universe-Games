export const WORDS = [
  "PLANET",
  "GALAXY",
  "STARS",
  "COMET",
  "SPACE",
  "ORBIT",
  "SOLAR",
  "MOONS",
  "ASTRO",
  "PILOT",
  "ALIEN",
  "RADAR",
  "LASER",
  "ROBOT",
  "CYBER",
  "GAMES",
  "PIXEL",
  "LEVEL",
  "SCORE",
  "QUEST",
  "MAGIC",
  "SWORD",
  "PLATE",
  "DREAM",
  "LIGHT",
  "NIGHT",
  "POWER",
  "WORLD",
  "IMAGE",
  "SOUND",
  "CLEAR",
  "BRAVE",
  "SHARP",
  "QUICK",
  "SMALL",
  "LARGE",
  "FRESH",
  "SMART",
  "COSMO",
  "NEON",
];

// For a true Wordle feel, we might want to stick to exactly 5 letters.
// I'll filter them just in case.
export const VALID_WORDS = WORDS.filter((w) => w.length === 5).map((w) =>
  w.toUpperCase()
);

export function getDailyWord() {
  // Use PST/PDT for midnight reset (UTC-8 / UTC-7)
  // We'll use a fixed offset of 8 hours for simplicity,
  // or just use Intl for robust date targeting
  const now = new Date();
  const pstDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).format(now);

  // Create a seed from the formatted PST date string
  const seed = pstDate
    .split("/")
    .reduce((acc, curr) => acc + parseInt(curr), 0);
  return VALID_WORDS[seed % VALID_WORDS.length];
}

export function getRandomWord() {
  return VALID_WORDS[Math.floor(Math.random() * VALID_WORDS.length)];
}
