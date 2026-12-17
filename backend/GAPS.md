# Known Gaps — rewritten Day 73

Six entries, each with a reason. Kinds: **scoped out** (a decision,
not a debt), **known limitation** (accepted, documented), **found
today** (real, unfixed), **considered and refused** (judgement).

## Scoped out deliberately

1. **No database.** In-memory repositories behind interfaces;
   Module 5 replaces them. Data is lost on restart — by design this
   far, and `npm run seed` is the recovery path.
2. **No payments.** Order totals are computed and stored; nothing
   charges a card or verifies a TeleBirr payment. `telebirrPhone` is
   a string, not an instrument. Receipts and refunds do not exist.

## Known limitations

3. **Refresh-token revocation is per-user, not per-device.** One
   refresh hash per user means logging out on a phone logs out the
   laptop too. Per-device revocation needs a hash per session —
   a schema decision for Module 5.
4. **Rate-limit counters are in memory.** Three instances would give
   three times the limit, and a restart resets every counter. Redis
   storage is a Module 7 deployment concern.
5. **`SupportMessage` has no `userId`.** Submissions are anonymous —
   triage cannot answer "who reported this". The ER diagram's
   `User─<SupportMessage` link is aspirational until the schema
   decision lands in Module 5.
6. **The orphan sweep is unverified above ~50 files.** The weekly
   cron deletes uploads no order references; it has only ever run
   against a handful of files because the local store makes volume
   artificial. First real exposure is Module 7's storage move.

## Found today, unfixed

7. **"Paginated" lists that are not.** `GET /restaurants/:id/orders`,
   `GET /restaurants/:id/dishes` and `GET /dishes?restaurantId=` all
   return the `Page<T>` shape but with `limit === total` — the query
   parameters are accepted and ignored. Fine at seed volume; a real
   restaurant with ten thousand orders would get all of them. The fix
   is threading `PageQueryDto` through three service methods — left
   for Module 5 where the repository layer gets real pagination
   anyway.

## What I would change

If I built this again I would put the database in during Week 11 rather
than behind an interface for four more weeks — the in-memory stores
made every test easy but hid the two places where "repository" was
actually pretending to be a transaction. Second, I would give
`SupportMessage` a `userId` on day one: retrofitting ownership onto an
anonymous entity is harder than designing it in, and Module 5 now has
to migrate data that was never attributable. Third, I would write the
authorisation matrix before the routes, not after — the matrix found
three holes that code review had walked past, which says the review
was reading for style, not for access.

## Considered and refused

8. **Dish availability is not pushed to customers.** `dish.updated`
   goes to the restaurant's room only. Pushing "this dish sold out"
   to every customer watching a menu was considered on Day 73 and
   refused: it is a broadcast to an unbounded audience for a fact
   most customers do not need in real time — they see it on the next
   menu fetch. If a "notify me" feature ever exists, it is a
   subscription, not a broadcast.
