# Known Gaps — Day 70

Five entries, written before anyone asked. Each says what is missing,
why, what it affects, and when it gets addressed.

## 1. No database — in-memory repositories

- **What**: all repositories are `Map`-backed classes behind interfaces;
  every restart reseeds from constants.
- **Why**: Module 4's scope was the API surface, not persistence.
- **Affects**: data does not survive restarts; no real concurrency,
  queries or transactions. `npm run seed` verifies a throwaway context —
  the running API is seeded by the repository constructors themselves.
- **When**: Module 5 replaces the implementations behind the same
  interfaces; `src/seed/seed.ts` and every service stay unchanged.

## 2. ~~`GET /restaurants/:id/orders` has no `@Roles`~~ — resolved Day 72

- **What**: any authenticated user can list any restaurant's orders.
- **Why**: flagged during the Day 69 collection build; the route predates
  the policy guards and was never revisited.
- **Affects**: order data (customer names, totals, statuses) is visible
  to strangers who know a restaurant id — an enumeration-grade leak.
- **Resolution**: `CheckRestaurantPolicy("viewOrders")` on the route —
  the owning restaurant's account and staff only; everyone else gets
  403. Covered by the collection's access-control folder.

## 3. Rate limits are per-process

- **What**: `ThrottlerGuard` keeps counters in memory.
- **Why**: single-instance deployment assumption baked in on Day 63.
- **Affects**: N instances give N× the configured limit; a restart resets
  every counter (a brute-force window reopens on deploy).
- **When**: accepted for the capstone; Redis-backed throttler storage is
  a Module 7 deployment concern.

## 4. No integration tests between unit and HTTP layers

- **What**: Jest specs cover pure policies/services; the Postman
  collection covers the whole app over HTTP. Nothing boots the app in
  Jest with a test database.
- **Why**: the pyramid's middle was always Module 6's job.
- **Affects**: a service-level regression that HTTP tests are too slow
  to catch cheaply would only surface in the collection run.
- **When**: Module 6 (Days 86–90) builds exactly this layer.

## 5. Orphan sweep has never run against volume

- **What**: the weekly `@Cron` enqueues a sweep that deletes uploads no
  order references; verified against a handful of files only.
- **Why**: the in-memory/local store makes large-volume testing
  artificial.
- **Affects**: a bug in `list()`/reference-checking at scale would first
  appear in production.
- **When**: accepted; revisit when storage moves to a real volume in
  Module 7.
