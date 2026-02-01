export interface ImposterWord {
  category: string;
  word: string;
  hint: string;
}

export const IMPOSTER_WORDS: ImposterWord[] = [
  {
    category: "Animals",
    word: "ELEPHANT",
    hint: "Heavy",
  },
  { category: "Animals", word: "GIRAFFE", hint: "Tall" },
  {
    category: "Food",
    word: "PIZZA",
    hint: "Cheesy",
  },
  {
    category: "Food",
    word: "SUSHI",
    hint: "Raw",
  },
  {
    category: "Places",
    word: "PARIS",
    hint: "Tower",
  },
  {
    category: "Places",
    word: "SPACE",
    hint: "Infinite",
  },
  {
    category: "Objects",
    word: "SMARTPHONE",
    hint: "Portable",
  },
  {
    category: "Objects",
    word: "BICYCLE",
    hint: "Pedal",
  },
  {
    category: "Movies",
    word: "STAR WARS",
    hint: "Saber",
  },
  {
    category: "Movies",
    word: "FROZEN",
    hint: "Ice",
  },
];
