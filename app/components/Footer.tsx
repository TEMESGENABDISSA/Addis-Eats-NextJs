import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-cream-200 bg-cream-100">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 font-display text-base font-semibold text-cream-50">
              ዐ
            </span>
            <span className="font-display text-lg font-semibold text-ink-900">
              Addis Eats
            </span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-500">
            Authentic Ethiopian food, delivered across Addis Ababa — injera,
            wat and coffee worth the wait.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-ink-700">
            Explore
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-ink-500">
            <li>
              <Link href="/menu" className="hover:text-brand-600">
                Our menu
              </Link>
            </li>
            <li>
              <Link href="/cart" className="hover:text-brand-600">
                Your cart
              </Link>
            </li>
            <li>
              <Link href="/checkout" className="hover:text-brand-600">
                Checkout
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-ink-700">
            Delivery areas
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-ink-500">
            {["Bole", "Kazanchis", "Piassa", "Megenagna"].map((area) => (
              <li key={area}>{area}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-cream-200 py-5 text-center text-xs text-ink-400">
        © 2026 Addis Eats. Ethiopian food, delivered.
      </div>
    </footer>
  );
}
