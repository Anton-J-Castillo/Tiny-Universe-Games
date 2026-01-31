"use client";

import { useState } from "react";
import { CARS, Car, getOwnedCars } from "./CarModels";
import Image from "next/image";

interface Props {
  onSelect: (car: Car) => void;
  onBack: () => void;
}

export default function CarSelection({ onSelect, onBack }: Props) {
  const [ownedCars] = useState<string[]>(() => getOwnedCars());
  const [selectedCar, setSelectedCar] = useState<Car | null>(null);

  const availableCars = CARS.filter((car) => ownedCars.includes(car.id));

  return (
    <div className="max-w-6xl mx-auto py-12 px-4">
      <button
        onClick={onBack}
        className="mb-8 text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2 font-black uppercase tracking-widest text-xs"
      >
        ← Back to Modes
      </button>

      <h2 className="text-4xl font-black text-center mb-12 text-foreground uppercase tracking-tight italic">
        CHOOSE YOUR CAR
      </h2>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {availableCars.map((car) => (
          <div
            key={car.id}
            className={`group bg-card rounded-3xl overflow-hidden border-2 transition-all duration-300 cursor-pointer shadow-lg ${
              selectedCar?.id === car.id
                ? "border-yellow-500 scale-105"
                : "border-border hover:border-yellow-500"
            }`}
            onClick={() => setSelectedCar(car)}
          >
            {/* Car Image */}
            <div
              className={`aspect-square relative bg-linear-to-br ${car.color} p-8`}
            >
              <Image
                src={car.image}
                alt={car.name}
                fill
                className="object-contain p-4"
              />
              {selectedCar?.id === car.id && (
                <div className="absolute top-4 right-4 bg-yellow-500 text-black px-3 py-1 rounded-full text-sm font-bold">
                  SELECTED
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
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-muted-foreground/60 font-black uppercase tracking-widest">
                    Speed
                  </div>
                  <div className="font-bold text-lg text-foreground">
                    {car.speed}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground/60 font-black uppercase tracking-widest">
                    Acceleration
                  </div>
                  <div className="font-bold text-lg text-foreground">
                    {car.acceleration}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedCar && (
        <div className="mt-12 text-center">
          <button
            onClick={() => onSelect(selectedCar)}
            className="bg-linear-to-r from-yellow-500 to-orange-500 hover:from-yellow-400 hover:to-orange-400 text-black px-12 py-4 rounded-xl font-bold text-xl transition-colors"
          >
            START RACE →
          </button>
        </div>
      )}
    </div>
  );
}
