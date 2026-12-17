import Link from "next/link";
import { notFound } from "next/navigation";
import AddToCartButton from "../AddToCartButton";
import { getDish, getDishes } from "../dishes";

type Props = {
  params: Promise<{ id: string }>;
};

// Pre-build all dish pages at build time
// Every dish is known at build time
export async function generateStaticParams() {
  const allDishes = await getDishes();
  return allDishes.map((dish: { id: string }) => ({ id: dish.id }));
}

// Async server component - fetches dish data on the server
export default async function DishPage({ params }: Props) {
  const { id } = await params;
  const dish = await getDish(id);

  if (!dish) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link
        href="/menu"
        className="text-sm font-medium text-ink-500 hover:text-brand-600"
      >
        ← Back to menu
      </Link>

      <div className="mt-6 overflow-hidden rounded-3xl border border-cream-200 bg-white shadow-sm">
        <div
          className={`flex h-56 items-center justify-center bg-gradient-to-br font-display text-7xl font-semibold text-white/90 ${
            dish.category === "Meat"
              ? "from-brand-500 to-brand-300"
              : "from-emerald-600 to-emerald-300"
          }`}
        >
          {dish.name.charAt(0)}
        </div>
        <div className="p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                {dish.category}
              </p>
              <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-ink-900">
                {dish.name}
              </h1>
            </div>
            <p className="font-display text-3xl font-semibold text-brand-600">
              {dish.price} <span className="text-base font-normal text-ink-400">birr</span>
            </p>
          </div>
          <p className="mt-4 leading-relaxed text-ink-500">
            Served on fresh teff injera with our house berbere and aromatic
            spices. Cooked to order — expect it hot.
          </p>
          <div className="mt-8 max-w-xs">
            <AddToCartButton id={dish.id} name={dish.name} price={dish.price} />
          </div>
        </div>
      </div>
    </div>
  );
}
