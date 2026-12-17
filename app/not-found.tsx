import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      <p className="font-display text-7xl font-semibold text-brand-500">404</p>
      <h1 className="mt-4 font-display text-3xl font-semibold text-ink-900">
        Page not found
      </h1>
      <p className="mt-3 text-ink-500">
        Sorry, we couldn't find what you were looking for — the dish may have
        sold out.
      </p>
      <Link
        href="/"
        className="mt-8 inline-block rounded-full bg-ink-900 px-6 py-3 text-sm font-semibold text-cream-50 transition-colors hover:bg-ink-700"
      >
        Back home
      </Link>
    </main>
  );
}
