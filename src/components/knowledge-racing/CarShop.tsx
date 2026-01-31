"use client";

import { useState } from "react";
import { CARS, getOwnedCars, getCoins, purchaseCar } from "./CarModels";
import Image from "next/image";

interface Props {
  onBack: () => void;
}

export default function CarShop({ onBack }: Props) {
  const [ownedCars, setOwnedCars] = useState<string[]>(() => getOwnedCars());
  const [coins, setCoinsState] = useState(() => getCoins());

  const handlePurchase = (carId: string) => {
    if (purchaseCar(carId)) {
      setOwnedCars(getOwnedCars());
      setCoinsState(getCoins());
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-12 px-4">
      <button
        onClick={onBack}
        className="mb-8 text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2 font-black uppercase tracking-widest text-xs"
      >
        ← Back
      </button>

      <div className="flex items-center justify-between mb-12">
        <h2 className="text-4xl font-black text-foreground italic tracking-tight">
          CAR SHOP
        </h2>
        <div className="bg-linear-to-r from-yellow-500 to-orange-500 text-black px-6 py-3 rounded-xl font-bold text-xl flex items-center gap-2">
          <span>💰</span>
          <span>{coins} Coins</span>
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {CARS.map((car) => {
          const owned = ownedCars.includes(car.id);
          const canAfford = coins >= car.price;

          return (
            <div
              key={car.id}
              className={`bg-card rounded-3xl overflow-hidden border-2 transition-all duration-300 shadow-lg ${
                owned
                  ? "border-green-500"
                  : canAfford
                    ? "border-border hover:border-yellow-500"
                    : "border-border opacity-60"
              }`}
            >
              {/* Car Image */}
              <div
                className={`aspect-video relative bg-linear-to-br ${car.color} p-8`}
              >
                <Image
                  src={car.image}
                  alt={car.name}
                  fill
                  className="object-contain p-4"
                />
                {owned && (
                  <div className="absolute top-4 right-4 bg-green-500 text-black px-3 py-1 rounded-full text-sm font-bold">
                    OWNED
                  </div>
                )}
              </div>

              {/* Car Info */}
              <div className="p-6">
                <h3 className="text-2xl font-bold mb-2 text-foreground">
                  {car.name}
                </h3>
                <p className="text-muted-foreground text-sm mb-4 font-medium">
                  {car.description}
                </p>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <div className="text-xs text-muted-foreground/60 font-black uppercase tracking-widest">
                      Speed
                    </div>
                    <div className="font-bold text-foreground">{car.speed}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground/60 font-black uppercase tracking-widest">
                      Acceleration
                    </div>
                    <div className="font-bold text-foreground">
                      {car.acceleration}
                    </div>
                  </div>
                </div>

                {/* Purchase Button */}
                {car.price === 0 ? (
                  <div className="w-full py-3 rounded-xl bg-muted text-center font-black uppercase tracking-widest text-[10px] text-muted-foreground/60">
                    STARTER CAR
                  </div>
                ) : owned ? (
                  <div className="w-full py-3 rounded-xl bg-green-600 text-center font-bold">
                    ✓ OWNED
                  </div>
                ) : canAfford ? (
                  <button
                    onClick={() => handlePurchase(car.id)}
                    className="w-full py-3 rounded-xl bg-linear-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 text-black font-black uppercase tracking-widest transition-colors shadow-lg"
                  >
                    BUY FOR {car.price} 💰
                  </button>
                ) : (
                  <div className="w-full py-3 rounded-xl bg-muted text-center font-black uppercase tracking-widest text-[10px] text-muted-foreground/60">
                    {car.price} 💰 (Need More Coins)
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
