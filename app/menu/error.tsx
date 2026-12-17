"use client";

export default function MenuError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
      <h2 className="font-display text-3xl font-semibold text-ink-900">
        Something went wrong
      </h2>
      <p className="mt-3 text-ink-500">{error.message}</p>
      <button
        onClick={() => reset()}
        className="mt-6 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
      >
        Try again
      </button>
    </main>
  );
}
