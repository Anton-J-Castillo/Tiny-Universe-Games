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
        className="mb-8 text-gray-500 hover:text-white transition-colors flex items-center gap-2"
      >
        ← Back
      </button>

      <div className="flex items-center justify-between mb-12">
        <h2 className="text-4xl font-black">CAR SHOP</h2>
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
              className={`bg-neutral-900 rounded-3xl overflow-hidden border-2 transition-all duration-300 ${
                owned
                  ? "border-green-500"
                  : canAfford
                  ? "border-neutral-800 hover:border-yellow-500"
                  : "border-neutral-800 opacity-60"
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
                <h3 className="text-2xl font-bold mb-2">{car.name}</h3>
                <p className="text-gray-400 text-sm mb-4">{car.description}</p>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <div className="text-xs text-gray-500">Speed</div>
                    <div className="font-bold">{car.speed}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500">Acceleration</div>
                    <div className="font-bold">{car.acceleration}</div>
                  </div>
                </div>

                {/* Purchase Button */}
                {car.price === 0 ? (
                  <div className="w-full py-3 rounded-xl bg-neutral-800 text-center font-bold text-gray-500">
                    STARTER CAR
                  </div>
                ) : owned ? (
                  <div className="w-full py-3 rounded-xl bg-green-600 text-center font-bold">
                    ✓ OWNED
                  </div>
                ) : canAfford ? (
                  <button
                    onClick={() => handlePurchase(car.id)}
                    className="w-full py-3 rounded-xl bg-linear-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 text-black font-bold transition-colors"
                  >
                    BUY FOR {car.price} 💰
                  </button>
                ) : (
                  <div className="w-full py-3 rounded-xl bg-neutral-800 text-center font-bold text-gray-600">
                    {car.price} 💰 (Not enough coins)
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
