export type Subject =
  | "math"
  | "english"
  | "history"
  | "science"
  | "general"
  | "vocabulary";

export interface Question {
  question: string;
  answer: string;
  options: string[];
  subject: Subject;
}

const mathQuestions: Omit<Question, "subject">[] = [
  { question: "12 + 8 = ?", answer: "20", options: ["18", "20", "22", "24"] },
  { question: "15 - 7 = ?", answer: "8", options: ["6", "7", "8", "9"] },
  { question: "6 × 7 = ?", answer: "42", options: ["36", "42", "48", "54"] },
  { question: "24 ÷ 4 = ?", answer: "6", options: ["4", "5", "6", "7"] },
  {
    question: "What is 50% of 80?",
    answer: "40",
    options: ["30", "35", "40", "45"],
  },
  { question: "9² = ?", answer: "81", options: ["72", "81", "90", "99"] },
  { question: "√64 = ?", answer: "8", options: ["6", "7", "8", "9"] },
  {
    question: "3 + 4 × 2 = ?",
    answer: "11",
    options: ["10", "11", "14", "16"],
  },
  {
    question: "Area of rectangle (L=5, W=3)?",
    answer: "15",
    options: ["8", "12", "15", "18"],
  },
  {
    question: "Perimeter of square (side=4)?",
    answer: "16",
    options: ["12", "14", "16", "18"],
  },
  {
    question: "What is 1/4 of 100?",
    answer: "25",
    options: ["20", "25", "30", "50"],
  },
  {
    question: "20% of 200?",
    answer: "40",
    options: ["20", "40", "60", "80"],
  },
  {
    question: "15 × 3 = ?",
    answer: "45",
    options: ["35", "45", "55", "65"],
  },
];

const englishQuestions: Omit<Question, "subject">[] = [
  {
    question: "Synonym of 'happy'?",
    answer: "Joyful",
    options: ["Sad", "Angry", "Joyful", "Tired"],
  },
  {
    question: "Antonym of 'hot'?",
    answer: "Cold",
    options: ["Warm", "Cool", "Cold", "Freezing"],
  },
  {
    question: "Plural of 'child'?",
    answer: "Children",
    options: ["Childs", "Children", "Childes", "Childrens"],
  },
  {
    question: "Past tense of 'run'?",
    answer: "Ran",
    options: ["Run", "Ran", "Runned", "Running"],
  },
  {
    question: "Which is a noun?",
    answer: "Book",
    options: ["Quickly", "Book", "Happy", "Run"],
  },
  {
    question: "Which is an adjective?",
    answer: "Beautiful",
    options: ["Run", "Quickly", "Beautiful", "Book"],
  },
  {
    question: "Correct spelling?",
    answer: "Receive",
    options: ["Recieve", "Receive", "Recive", "Receeve"],
  },
  {
    question: "Which is a verb?",
    answer: "Jump",
    options: ["Happy", "Book", "Jump", "Quickly"],
  },
  {
    question: "Synonym of 'big'?",
    answer: "Large",
    options: ["Small", "Tiny", "Large", "Little"],
  },
  {
    question: "Antonym of 'fast'?",
    answer: "Slow",
    options: ["Quick", "Rapid", "Slow", "Swift"],
  },
];

const vocabularyQuestions: Omit<Question, "subject">[] = [
  {
    question: "Meaning of 'Abundant'?",
    answer: "Existing in large quantities",
    options: [
      "Very rare",
      "Existing in large quantities",
      "Extremely old",
      "Broken",
    ],
  },
  {
    question: "Meaning of 'Reluctant'?",
    answer: "Unwilling and hesitant",
    options: [
      "Eager and excited",
      "Unwilling and hesitant",
      "Very fast",
      "Extremely quiet",
    ],
  },
  {
    question: "Meaning of 'Diligent'?",
    answer: "Showing care and effort",
    options: ["Lazy", "Showing care and effort", "Angry", "Forgetful"],
  },
  {
    question: "Meaning of 'Eloquent'?",
    answer: "Fluent and persuasive in speech",
    options: [
      "Loud and noisy",
      "Fluent and persuasive in speech",
      "Shy",
      "Confused",
    ],
  },
  {
    question: "Meaning of 'Benevolent'?",
    answer: "Well-meaning and kindly",
    options: ["Cruel", "Well-meaning and kindly", "Rich", "Famous"],
  },
  {
    question: "Meaning of 'Placid'?",
    answer: "Calm and peaceful",
    options: ["Dangerous", "Calm and peaceful", "Crowded", "Cold"],
  },
  {
    question: "Meaning of 'Vivid'?",
    answer: "Producing powerful feelings or clear images",
    options: [
      "Dull",
      "Producing powerful feelings or clear images",
      "Quiet",
      "Small",
    ],
  },
  {
    question: "Meaning of 'Peculiar'?",
    answer: "Strange or odd",
    options: ["Normal", "Strange or odd", "Beautiful", "Expensive"],
  },
  {
    question: "Meaning of 'Obscure'?",
    answer: "Not discovered or known about",
    options: ["Famous", "Not discovered or known about", "Bright", "Easy"],
  },
  {
    question: "Meaning of 'Resilient'?",
    answer: "Able to withstand or recover quickly",
    options: ["Weak", "Able to withstand or recover quickly", "Fast", "Heavy"],
  },
  {
    question: "Meaning of 'Meticulous'?",
    answer: "Showing great attention to detail",
    options: ["Careless", "Showing great attention to detail", "Old", "Busy"],
  },
  {
    question: "Meaning of 'Austere'?",
    answer: "Severe or strict in manner",
    options: [
      "Friendly",
      "Severe or strict in manner",
      "Wealthy",
      "Complicated",
    ],
  },
  {
    question: "Meaning of 'Ephemeral'?",
    answer: "Lasting for a very short time",
    options: [
      "Lasting forever",
      "Lasting for a very short time",
      "Strong",
      "Blue",
    ],
  },
  {
    question: "Meaning of 'Capricious'?",
    answer: "Given to sudden changes of mood",
    options: ["Steady", "Given to sudden changes of mood", "Brave", "Quiet"],
  },
  {
    question: "Meaning of 'Dormant'?",
    answer: "Temporarily inactive",
    options: [
      "Always awake",
      "Temporarily inactive",
      "Very loud",
      "Full of energy",
    ],
  },
  {
    question: "Meaning of 'Heed'?",
    answer: "Pay attention to",
    options: ["Ignore", "Pay attention to", "Run away", "Sleep"],
  },
  {
    question: "Meaning of 'Inevitable'?",
    answer: "Certain to happen",
    options: ["Impossible", "Certain to happen", "Unlikely", "Hidden"],
  },
  {
    question: "Meaning of 'Nostalgia'?",
    answer: "Sentimental longing for the past",
    options: [
      "Fear of future",
      "Sentimental longing for the past",
      "Extreme anger",
      "Physical pain",
    ],
  },
  {
    question: "Meaning of 'Superfluous'?",
    answer: "Unnecessary, more than enough",
    options: [
      "Essential",
      "Unnecessary, more than enough",
      "Very small",
      "Broken",
    ],
  },
  {
    question: "Meaning of 'Verbose'?",
    answer: "Using more words than needed",
    options: ["Quiet", "Using more words than needed", "Angry", "Poor"],
  },
  {
    question: "Meaning of 'Zealous'?",
    answer: "Showing great energy or enthusiasm",
    options: ["Bored", "Showing great energy or enthusiasm", "Tired", "Lazy"],
  },
];

const historyQuestions: Omit<Question, "subject">[] = [
  {
    question: "Who discovered America?",
    answer: "Columbus",
    options: ["Magellan", "Columbus", "Drake", "Vespucci"],
  },
  {
    question: "Year of American Independence?",
    answer: "1776",
    options: ["1765", "1776", "1783", "1789"],
  },
  {
    question: "First US President?",
    answer: "Washington",
    options: ["Jefferson", "Adams", "Washington", "Franklin"],
  },
  {
    question: "Year WWI started?",
    answer: "1914",
    options: ["1912", "1914", "1916", "1918"],
  },
  {
    question: "Ancient Egyptian writing?",
    answer: "Hieroglyphics",
    options: ["Cuneiform", "Hieroglyphics", "Sanskrit", "Latin"],
  },
  {
    question: "Roman numeral for 50?",
    answer: "L",
    options: ["C", "L", "D", "V"],
  },
  {
    question: "Who painted Mona Lisa?",
    answer: "Da Vinci",
    options: ["Michelangelo", "Da Vinci", "Raphael", "Donatello"],
  },
  {
    question: "Year Columbus sailed?",
    answer: "1492",
    options: ["1482", "1492", "1502", "1512"],
  },
  {
    question: "Ancient Rome's language?",
    answer: "Latin",
    options: ["Greek", "Latin", "Hebrew", "Arabic"],
  },
  {
    question: "Great Wall built in?",
    answer: "China",
    options: ["Japan", "China", "Korea", "Mongolia"],
  },
];

const scienceQuestions: Omit<Question, "subject">[] = [
  {
    question: "Planets in solar system?",
    answer: "8",
    options: ["7", "8", "9", "10"],
  },
  {
    question: "Chemical symbol for water?",
    answer: "H2O",
    options: ["H2O", "CO2", "O2", "NaCl"],
  },
  {
    question: "Largest planet?",
    answer: "Jupiter",
    options: ["Saturn", "Jupiter", "Neptune", "Uranus"],
  },
  {
    question: "Speed of light?",
    answer: "300,000 km/s",
    options: ["150,000 km/s", "300,000 km/s", "450,000 km/s", "600,000 km/s"],
  },
  {
    question: "Human bones count?",
    answer: "206",
    options: ["196", "206", "216", "226"],
  },
  {
    question: "Boiling point of water?",
    answer: "100°C",
    options: ["90°C", "95°C", "100°C", "105°C"],
  },
  {
    question: "Closest star to Earth?",
    answer: "Sun",
    options: ["Proxima", "Sun", "Sirius", "Alpha"],
  },
  {
    question: "Photosynthesis produces?",
    answer: "Oxygen",
    options: ["Carbon", "Oxygen", "Nitrogen", "Hydrogen"],
  },
  {
    question: "Earth's atmosphere is mostly?",
    answer: "Nitrogen",
    options: ["Oxygen", "Nitrogen", "Carbon", "Hydrogen"],
  },
  {
    question: "Smallest unit of life?",
    answer: "Cell",
    options: ["Atom", "Molecule", "Cell", "Tissue"],
  },
];

const generalQuestions: Omit<Question, "subject">[] = [
  {
    question: "Capital of France?",
    answer: "Paris",
    options: ["London", "Paris", "Berlin", "Rome"],
  },
  {
    question: "Largest ocean?",
    answer: "Pacific",
    options: ["Atlantic", "Pacific", "Indian", "Arctic"],
  },
  {
    question: "Tallest mountain?",
    answer: "Everest",
    options: ["K2", "Everest", "Kilimanjaro", "Denali"],
  },
  {
    question: "Longest river?",
    answer: "Nile",
    options: ["Amazon", "Nile", "Yangtze", "Mississippi"],
  },
  {
    question: "Largest continent?",
    answer: "Asia",
    options: ["Africa", "Asia", "Europe", "Americas"],
  },
  {
    question: "How many continents?",
    answer: "7",
    options: ["5", "6", "7", "8"],
  },
  {
    question: "Capital of Japan?",
    answer: "Tokyo",
    options: ["Kyoto", "Tokyo", "Osaka", "Nagoya"],
  },
  {
    question: "Largest country by area?",
    answer: "Russia",
    options: ["Canada", "Russia", "China", "USA"],
  },
  {
    question: "Currency of UK?",
    answer: "Pound",
    options: ["Euro", "Pound", "Dollar", "Franc"],
  },
  {
    question: "Olympic rings count?",
    answer: "5",
    options: ["4", "5", "6", "7"],
  },
];

export function generateQuestion(subject?: Subject): Question {
  const subjects: Subject[] = [
    "math",
    "english",
    "history",
    "science",
    "general",
    "vocabulary",
  ];
  const selectedSubject =
    subject || subjects[Math.floor(Math.random() * subjects.length)];

  let pool: Omit<Question, "subject">[];
  switch (selectedSubject) {
    case "math":
      pool = mathQuestions;
      break;
    case "english":
      pool = englishQuestions;
      break;
    case "history":
      pool = historyQuestions;
      break;
    case "science":
      pool = scienceQuestions;
      break;
    case "general":
      pool = generalQuestions;
      break;
    case "vocabulary":
      pool = vocabularyQuestions;
      break;
  }

  const selected = pool[Math.floor(Math.random() * pool.length)];
  return { ...selected, subject: selectedSubject };
}
