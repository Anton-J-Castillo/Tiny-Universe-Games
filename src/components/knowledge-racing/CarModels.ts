export interface Car {
  id: string;
  name: string;
  image: string;
  price: number;
  speed: number;
  acceleration: number;
  description: string;
  color: string;
}

export const CARS: Car[] = [
  {
    id: "speedster",
    name: "Speedster",
    image: "/KnowledgeRacingCar1.png",
    price: 0,
    speed: 100,
    acceleration: 10,
    description: "Your trusty starter car. Reliable and ready to race!",
    color: "from-blue-500 to-cyan-500",
  },
  {
    id: "racer",
    name: "Racer",
    image: "/KnowledgeRacingCar2.png",
    price: 500,
    speed: 110,
    acceleration: 12,
    description: "A sleek upgrade with improved speed and handling.",
    color: "from-green-500 to-emerald-500",
  },
  {
    id: "turbo",
    name: "Turbo",
    image: "/KnowledgeRacingCar3.png",
    price: 1000,
    speed: 120,
    acceleration: 14,
    description: "Turbocharged performance for serious racers.",
    color: "from-purple-500 to-pink-500",
  },
  {
    id: "lightning",
    name: "Lightning",
    image: "/KnowledgeRacingCar4.png",
    price: 2000,
    speed: 130,
    acceleration: 16,
    description: "Lightning-fast acceleration and top-tier speed.",
    color: "from-yellow-500 to-orange-500",
  },
  {
    id: "champion",
    name: "Champion",
    image: "/KnowledgeRacingCar5.png",
    price: 5000,
    speed: 150,
    acceleration: 20,
    description: "The ultimate racing machine. Unmatched performance!",
    color: "from-red-500 to-rose-600",
  },
];

export function getOwnedCars(): string[] {
  if (typeof window === "undefined") return ["speedster"];
  const owned = localStorage.getItem("knowledgeRacing_ownedCars");
  return owned ? JSON.parse(owned) : ["speedster"];
}

export function setOwnedCars(carIds: string[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("knowledgeRacing_ownedCars", JSON.stringify(carIds));
}

export function getCoins(): number {
  if (typeof window === "undefined") return 0;
  const coins = localStorage.getItem("knowledgeRacing_coins");
  return coins ? parseInt(coins, 10) : 0;
}

export function setCoins(amount: number): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("knowledgeRacing_coins", amount.toString());
}

export function addCoins(amount: number): void {
  setCoins(getCoins() + amount);
}

export function purchaseCar(carId: string): boolean {
  const car = CARS.find((c) => c.id === carId);
  if (!car) return false;

  const coins = getCoins();
  if (coins < car.price) return false;

  const owned = getOwnedCars();
  if (owned.includes(carId)) return false;

  setCoins(coins - car.price);
  setOwnedCars([...owned, carId]);
  return true;
}
