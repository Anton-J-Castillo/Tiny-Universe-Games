export interface HangmanWord {
  word: string;
  category: string;
}

export const HANGMAN_WORDS: HangmanWord[] = [
  { word: "ANTIGRAVITY", category: "Physics" },
  { word: "MULTIVERSE", category: "Cosmology" },
  { word: "QUANTUM", category: "Physics" },
  { word: "CYBERSPACE", category: "Technology" },
  { word: "SYNAPSE", category: "Biology" },
  { word: "NEBULA", category: "Space" },
  { word: "GALACTIC", category: "Space" },
  { word: "ODYSSEY", category: "Literature" },
  { word: "HORIZON", category: "Geography" },
  { word: "INFINITY", category: "Mathematics" },
  { word: "PROTOCOL", category: "Computing" },
  { word: "SPECTRUM", category: "Physics" },
  { word: "VORTEX", category: "Phenomenon" },
  { word: "NEXUS", category: "Connectivity" },
  { word: "ECLIPSE", category: "Astronomy" },
  { word: "SUPERNOVA", category: "Astronomy" },
  { word: "TELEPORT", category: "Sci-Fi" },
  { word: "DIMENSION", category: "Physics" },
  { word: "COSMOS", category: "Space" },
  { word: "STARLIGHT", category: "Nature" },
  { word: "ORBITAL", category: "Physics" },
  { word: "PLASMA", category: "Science" },
  { word: "ZENITH", category: "Position" },
  { word: "FRACTAL", category: "Mathematics" },
  { word: "ATMOSPHERE", category: "Environment" },
  { word: "VELOCITY", category: "Physics" },
  { word: "ENTROPY", category: "Physics" },
  { word: "GRAVITY", category: "Physics" },
  { word: "ASTEROID", category: "Space" },
  { word: "COMET", category: "Space" },
  { word: "BLACKHOLE", category: "Astronomy" },
  { word: "CONSTELLATION", category: "Astronomy" },
  { word: "VOYAGER", category: "History" },
  { word: "PARALLEL", category: "Geometry" },
  { word: "MATRIX", category: "Mathematics" },
  { word: "SIMULATION", category: "Computing" },
  { word: "AVATAR", category: "Digital" },
  { word: "DIGITAL", category: "Technology" },
  { word: "SILICON", category: "Elements" },
  { word: "ROBOTIC", category: "Technology" },
  { word: "ANDROID", category: "Robotics" },
  { word: "CYBORG", category: "Robotics" },
  { word: "SYNTHETIC", category: "Chemistry" },
  { word: "BIONIC", category: "Technology" },
  { word: "KINETIC", category: "Physics" },
];

export function getRandomWord(): HangmanWord {
  return HANGMAN_WORDS[Math.floor(Math.random() * HANGMAN_WORDS.length)];
}
