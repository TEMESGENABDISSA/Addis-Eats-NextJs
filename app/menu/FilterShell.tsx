"use client";

import { useState, useEffect } from "react";
import type { Dish } from "./dishes";

type FilterShellProps = {
  children: React.ReactNode;
  dishes: Dish[];
  onAllDishes?: (dishes: Dish[]) => void;
};

export default function FilterShell({ children, dishes, onAllDishes }: FilterShellProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const categories = ["All", ...new Set(dishes.map((dish) => dish.category))];

  // Notify parent of all dishes when dishes prop changes
  useEffect(() => {
    if (onAllDishes) {
      onAllDishes(dishes);
    }
  }, [dishes, onAllDishes]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-2">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setSelectedCategory(category)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              selectedCategory === category
                ? "bg-brand-600 text-white shadow-sm"
                : "bg-white text-ink-700 ring-1 ring-cream-300 hover:bg-cream-100"
            }`}
          >
            {category}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
