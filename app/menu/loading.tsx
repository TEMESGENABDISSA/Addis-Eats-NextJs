export default function Loading() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="h-10 w-64 animate-pulse rounded-lg bg-cream-200" />
      <div className="mt-4 h-4 w-96 max-w-full animate-pulse rounded bg-cream-200" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-56 animate-pulse rounded-2xl bg-cream-200"
          />
        ))}
      </div>
    </main>
  );
}
