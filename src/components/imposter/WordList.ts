export interface ImposterWord {
  category: string;
  word: string;
  hint: string;
}

export const IMPOSTER_WORDS: ImposterWord[] = [
  {
    category: "Animals",
    word: "ELEPHANT",
    hint: "It's a very large land mammal with a trunk.",
  },
  { category: "Animals", word: "GIRAFFE", hint: "It has a very long neck." },
  {
    category: "Food",
    word: "PIZZA",
    hint: "A round Italian dish with cheese and toppings.",
  },
  {
    category: "Food",
    word: "SUSHI",
    hint: "Japanese dish with rice and raw fish.",
  },
  {
    category: "Places",
    word: "PARIS",
    hint: "The capital of France, known for a famous tower.",
  },
  {
    category: "Places",
    word: "SPACE",
    hint: "The infinite void beyond Earth.",
  },
  {
    category: "Objects",
    word: "SMARTPHONE",
    hint: "A portable device for calling and internet.",
  },
  {
    category: "Objects",
    word: "BICYCLE",
    hint: "A two-wheeled vehicle you pedal.",
  },
  {
    category: "Movies",
    word: "STAR WARS",
    hint: "A space opera franchise with lightsabers.",
  },
  {
    category: "Movies",
    word: "FROZEN",
    hint: "Animated movie with a snow queen.",
  },
];
