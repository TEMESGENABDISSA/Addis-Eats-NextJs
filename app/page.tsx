import Link from "next/link";
import { dishes } from "./menu/dishes";

const features = [
  {
    title: "Cooked to order",
    body: "Every wat simmers until it's ready — never sitting under a heat lamp.",
  },
  {
    title: "Real injera",
    body: "Teff injera baked fresh each morning at our partner kitchens.",
  },
  {
    title: "Fast across the city",
    body: "Bole to Kazanchis in under 45 minutes, hot and fresh on arrival.",
  },
];

export default function HomePage() {
  const featured = dishes.slice(0, 4);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-900 text-cream-50">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.13]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #c9502b 0%, transparent 45%), radial-gradient(circle at 80% 80%, #e8a33d 0%, transparent 40%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold-400">
            Addis Ababa · Est. kitchens across the city
          </p>
          <h1 className="mt-4 max-w-2xl font-display text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Ethiopian food, delivered hot.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream-200">
            Doro Wat, Kitfo, Shiro and Firfir from the city's best kitchens —
            on fresh injera, at your door.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/menu"
              className="rounded-full bg-brand-500 px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-400"
            >
              Browse the menu
            </Link>
            <Link
              href="/checkout"
              className="rounded-full border border-cream-300/30 px-7 py-3.5 text-sm font-semibold text-cream-100 transition-colors hover:border-cream-200 hover:bg-white/5"
            >
              Track an order
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-cream-200 bg-white p-6 shadow-sm"
            >
              <h2 className="font-display text-lg font-semibold text-ink-900">
                {f.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">
                {f.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured dishes */}
      <section className="border-t border-cream-200 bg-cream-100">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-ink-900">
                Customer favourites
              </h2>
              <p className="mt-2 text-ink-500">
                A taste of what's on the menu today.
              </p>
            </div>
            <Link
              href="/menu"
              className="hidden text-sm font-semibold text-brand-600 hover:text-brand-700 sm:block"
            >
              Full menu →
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((dish) => (
              <Link
                key={dish.id}
                href={`/menu/${dish.id}`}
                className="group rounded-2xl border border-cream-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex h-24 items-center justify-center rounded-xl bg-gradient-to-br from-brand-100 to-gold-400/40 font-display text-3xl font-semibold text-brand-700">
                  {dish.name.charAt(0)}
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-ink-900 group-hover:text-brand-700">
                  {dish.name}
                </h3>
                <p className="mt-1 text-sm text-ink-500">
                  {dish.category} · {dish.price} birr
                </p>
              </Link>
            ))}
          </div>

          <Link
            href="/menu"
            className="mt-8 inline-block rounded-full bg-ink-900 px-6 py-3 text-sm font-semibold text-cream-50 transition-colors hover:bg-ink-700 sm:hidden"
          >
            Full menu →
          </Link>
        </div>
      </section>
    </div>
  );
}
