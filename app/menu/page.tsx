"use client";

import { useState } from "react";
import DishList from "./DishList";
import FilterShell from "./FilterShell";
import SearchBox from "./SearchBox";
import type { Dish } from "./dishes";

type PaginatedDishesResponse = {
  dishes: Dish[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export default function MenuPage() {
  const [searchResponse, setSearchResponse] = useState<PaginatedDishesResponse | null>(null);
  const [allDishes, setAllDishes] = useState<Dish[]>([]);

  const handleFilteredDishes = (response: PaginatedDishesResponse | null) => {
    setSearchResponse(response);
  };

  const handleAllDishes = (dishes: Dish[]) => {
    setAllDishes(dishes);
  };

  const dishesToDisplay = searchResponse ? searchResponse.dishes : allDishes;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <header className="mb-8">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-ink-900">
          Our menu
        </h1>
        <p className="mt-2 max-w-xl text-ink-500">
          Every dish is cooked to order and served on fresh injera. Prices in
          birr, delivery included across Addis Ababa.
        </p>
      </header>
      <SearchBox onFilteredDishes={handleFilteredDishes} allDishes={allDishes} />
      <FilterShell dishes={dishesToDisplay} onAllDishes={handleAllDishes}>
        <DishList dishes={dishesToDisplay} />
      </FilterShell>
    </div>
  );
}
