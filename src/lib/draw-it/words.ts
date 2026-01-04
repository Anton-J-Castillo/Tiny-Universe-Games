export interface DrawWord {
  word: string;
  category: string;
  difficulty: "Easy" | "Medium" | "Hard";
}

export const DRAW_WORDS: DrawWord[] = [
  // Easy
  { word: "Sun", category: "Nature", difficulty: "Easy" },
  { word: "Moon", category: "Nature", difficulty: "Easy" },
  { word: "Tree", category: "Nature", difficulty: "Easy" },
  { word: "House", category: "Objects", difficulty: "Easy" },
  { word: "Car", category: "Transport", difficulty: "Easy" },
  { word: "Cat", category: "Animals", difficulty: "Easy" },
  { word: "Dog", category: "Animals", difficulty: "Easy" },
  { word: "Fish", category: "Animals", difficulty: "Easy" },
  { word: "Ball", category: "Sports", difficulty: "Easy" },
  { word: "Apple", category: "Food", difficulty: "Easy" },
  { word: "Banana", category: "Food", difficulty: "Easy" },
  { word: "Smile", category: "Faces", difficulty: "Easy" },
  { word: "Clock", category: "Objects", difficulty: "Easy" },
  { word: "Book", category: "Objects", difficulty: "Easy" },
  { word: "Cloud", category: "Nature", difficulty: "Easy" },

  // Medium
  { word: "Mountain", category: "Nature", difficulty: "Medium" },
  { word: "Elephant", category: "Animals", difficulty: "Medium" },
  { word: "Giraffe", category: "Animals", difficulty: "Medium" },
  { word: "Airplane", category: "Transport", difficulty: "Medium" },
  { word: "Bicycle", category: "Transport", difficulty: "Medium" },
  { word: "Pizza", category: "Food", difficulty: "Medium" },
  { word: "Hamburger", category: "Food", difficulty: "Medium" },
  { word: "Sunglasses", category: "Accessories", difficulty: "Medium" },
  { word: "Backpack", category: "Objects", difficulty: "Medium" },
  { word: "Computer", category: "Tech", difficulty: "Medium" },
  { word: "Guitar", category: "Music", difficulty: "Medium" },
  { word: "Piano", category: "Music", difficulty: "Medium" },
  { word: "Volcano", category: "Nature", difficulty: "Medium" },
  { word: "Lighthouse", category: "Buildings", difficulty: "Medium" },
  { word: "Spaceship", category: "Sci-Fi", difficulty: "Medium" },

  // Hard
  { word: "Eiffel Tower", category: "Landmarks", difficulty: "Hard" },
  { word: "Great Wall", category: "Landmarks", difficulty: "Hard" },
  { word: "Avalanche", category: "Nature", difficulty: "Hard" },
  { word: "Photosynthesis", category: "Science", difficulty: "Hard" },
  { word: "Kaleidoscope", category: "Objects", difficulty: "Hard" },
  { word: "Trombone", category: "Music", difficulty: "Hard" },
  { word: "Satellite", category: "Space", difficulty: "Hard" },
  { word: "Conveyor Belt", category: "Industry", difficulty: "Hard" },
  { word: "Jack-o-lantern", category: "Holiday", difficulty: "Hard" },
  { word: "Chandelier", category: "Furniture", difficulty: "Hard" },
  { word: "Hammock", category: "Furniture", difficulty: "Hard" },
  { word: "Windmill", category: "Buildings", difficulty: "Hard" },
  { word: "Skeleton", category: "Science", difficulty: "Hard" },
  { word: "Dragonfly", category: "Animals", difficulty: "Hard" },
  { word: "Octopus", category: "Animals", difficulty: "Hard" },
];
