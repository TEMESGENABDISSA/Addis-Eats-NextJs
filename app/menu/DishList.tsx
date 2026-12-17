import Link from "next/link";
import AddToCartButton from "./AddToCartButton";
import type { Dish } from "./dishes";

const categoryStyles: Record<string, string> = {
  Meat: "from-brand-500 to-brand-300",
  Vegetarian: "from-emerald-600 to-emerald-300",
};

function tileClass(category: string) {
  return `bg-gradient-to-br ${categoryStyles[category] ?? "from-ink-700 to-ink-500"}`;
}

export default function DishList({ dishes }: { dishes: Dish[] }) {
  if (dishes.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-cream-300 bg-white/60 px-6 py-12 text-center text-ink-500">
        No dishes match your search.
      </p>
    );
  }

  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {dishes.map((dish) => (
        <li
          key={dish.id}
          className="group flex flex-col rounded-2xl border border-cream-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
        >
          <Link
            href={`/menu/${dish.id}`}
            className={`flex h-32 items-center justify-center rounded-xl bg-gradient-to-br font-display text-4xl font-semibold text-white/90 ${tileClass(dish.category)}`}
          >
            {dish.name.charAt(0)}
          </Link>
          <div className="mt-4 flex flex-1 flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Link
                  href={`/menu/${dish.id}`}
                  className="font-display text-lg font-semibold text-ink-900 hover:text-brand-700"
                >
                  {dish.name}
                </Link>
                <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-ink-400">
                  {dish.category}
                </p>
              </div>
              <span className="font-display text-lg font-semibold text-brand-600">
                {dish.price} <span className="text-sm font-normal text-ink-400">birr</span>
              </span>
            </div>
            <div className="mt-4">
              <AddToCartButton id={dish.id} name={dish.name} price={dish.price} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
