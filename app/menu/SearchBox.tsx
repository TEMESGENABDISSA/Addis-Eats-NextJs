"use client";

import { useState, useEffect } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { useDebounce } from "@/lib/useDebounce";
import type { Dish } from "./dishes";

type PaginatedDishesResponse = {
  dishes: Dish[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type SearchBoxProps = {
  onFilteredDishes: (response: PaginatedDishesResponse | null) => void;
  allDishes: Dish[];
};

export default function SearchBox({ onFilteredDishes, allDishes }: SearchBoxProps) {
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounce(term, 300);

  const { data, isLoading } = useSWR<PaginatedDishesResponse>(
    debounced ? `/api/dishes?q=${debounced}&page=${page}` : null,
    fetcher,
    {
      keepPreviousData: true,
    }
  );

  // Reset to page 1 when search term changes
  useEffect(() => {
    setPage(1);
  }, [debounced]);

  // When search results change, notify parent
  useEffect(() => {
    if (data !== undefined) {
      onFilteredDishes(data);
    } else if (!debounced) {
      // No search term, show all dishes (unpaginated from parent)
      onFilteredDishes(null);
    }
  }, [data, debounced, onFilteredDishes]);

  return (
    <div className="mb-8">
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
          />
        </svg>
        <input
          type="text"
          placeholder="Search dishes — try “doro” or “kitfo”…"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="w-full rounded-full border-0 bg-white py-3 pl-11 pr-4 text-sm text-ink-900 shadow-sm ring-1 ring-cream-300 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>
      {isLoading && (
        <p className="mt-2 text-sm text-ink-400">Searching…</p>
      )}
      {data && data.totalPages > 1 && (
        <div className="mt-3 flex items-center gap-2 text-sm">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="rounded-full bg-white px-4 py-1.5 font-medium text-ink-700 ring-1 ring-cream-300 transition-colors hover:bg-cream-100 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="px-2 text-ink-500">
            Page {page} of {data.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
            disabled={page === data.totalPages}
            className="rounded-full bg-white px-4 py-1.5 font-medium text-ink-700 ring-1 ring-cream-300 transition-colors hover:bg-cream-100 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
