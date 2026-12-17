# Addis Eats — Design

Reverse-architected on Day 71 from the running system (Days 55–70).
Sections describe what the system *should* be; Section 7 marks where
the code disagrees. Days 72–74 execute Section 7.

## 1. Purpose and scope

A food-delivery API for Addis Ababa: restaurants publish menus, customers
place orders across a five-state status machine, couriers carry them,
staff oversee everything, and support messages are triaged by an AI
queue. It demonstrates the full backend surface — auth, authorisation,
validation, uploads, notifications, real-time, jobs, and a tested API.

**Deliberately out of scope:** payments processing (order totals are
computed but never charged — TeleBirr is recorded as a phone number
only), a real database (in-memory repositories behind interfaces until
Module 5), user accounts deletion/management beyond register+logout,
order receipts/invoices, and any production deployment.

## 2. Data model

Six entities. `Order` links to `User` **twice** — `customerId` and a
nullable `courierId` (an order exists before anyone carries it, which
is why every courier check must handle null). `OrderLine` is a real
entity, not an array field: Module 5 turns it into a table.

```mermaid
erDiagram
    USER ||--o{ ORDER : "places (customerId)"
    USER ||--o{ ORDER : "carries (courierId, nullable)"
    USER ||--o| RESTAURANT : "owns (restaurantId)"
    RESTAURANT ||--o{ DISH : "serves"
    RESTAURANT ||--o{ ORDER : "fulfils"
    ORDER ||--|{ ORDER_LINE : "contains"
    DISH ||--o{ ORDER_LINE : "is ordered as"
    USER ||--o{ SUPPORT_MESSAGE : "submits"

    USER { int id PK
           string email UK
           string passwordHash
           string roles "csv: customer|courier|restaurant|staff"
           int restaurantId FK "nullable"
           string refreshHash "nullable" }
    RESTAURANT { int id PK
                 string name
                 string area
                 boolean isOpen
                 string imageKey "nullable" }
    DISH { int id PK
           int restaurantId FK
           string name
           int priceSantim
           string imageKey "nullable" }
    ORDER { int id PK
            int customerId FK
            int courierId FK "nullable"
            string customerName
            string area
            string status
            int restaurantId FK
            int totalSantim
            string telebirrPhone "nullable" }
    ORDER_LINE { int orderId FK
                 int dishId FK
                 int quantity }
    SUPPORT_MESSAGE { int id PK
                      int userId FK "nullable — see §7"
                      string text
                      string category "nullable"
                      string urgency "nullable"
                      string status "pending|done|fallback" }
```

### Invariants and where each is enforced

| Invariant | Enforced in | Module 5 moves it to |
|---|---|---|
| Order has ≥1 line | `CreateOrderDto.lines` — `@ArrayNotEmpty()` | CHECK via FK/join, DTO stays |
| Quantity is 1–20 | `OrderLineDto.quantity` — `@IsPositive() @Max(20)` | stays in DTO |
| `totalSantim` = Σ(lines × price) + area fee | `OrdersService.create` — computed server-side, client value ignored | §7 row 1, fixed Day 72 |
| Every line's dish belongs to `restaurantId` | `OrdersService.create` — dish lookup is scoped to the order's restaurant | §7 row 3, fixed Day 72 |
| `OrderLine` captures `unitPriceSantim` | `OrdersService.create` — snapshotted from `dish.priceSantim` | §7 row 2, fixed Day 72 |
| Status only moves through six transitions | `OrdersService.ALLOWED_TRANSITIONS` | keep in service; DB CHECK optional |
| DELIVERED / CANCELLED are terminal | same table (empty arrays) | same |
| Email is unique | `UsersService.register` → 409 (in-memory scan) | `UNIQUE` constraint |
| Stranger's order reads as 404 | `OrderPolicyGuard` + `OrderPolicy` | unchanged — policy stays in app |

DTOs validate one request in isolation; rules needing other rows live
in services; uniqueness and foreign keys move to the schema in Module 5.

### Status machine — five transitions, nothing else

| From | To | Who |
|---|---|---|
| PENDING | PREPARING | restaurant accepts |
| PENDING | CANCELLED | customer (owner) or restaurant refuses |
| PREPARING | ON_THE_WAY | courier collects |
| PREPARING | CANCELLED | restaurant only |
| ON_THE_WAY | DELIVERED | assigned courier |
| — | — | DELIVERED, CANCELLED are terminal; anything else → 409 |

Implemented as `TRANSITIONS` + `canTransition` in `orders/transitions.ts`
— one lookup table carrying the allowed roles per move, exercised by a
25-case table-driven spec. Policy guards resource scope (assigned
courier, owning restaurant); the table answers whether the move exists.

## 3. API contract

All routes under `/api/v1`. "Auth" = bearer token required unless
marked Public. Refusals list the codes the handler can actually produce.

| Route | Method | Auth | Success | Refuses with |
|---|---|---|---|---|
| /health | GET | Public | 200 `{ok}` | — |
| /auth/register | POST | Public, 3/hr | 201 User | 400, 409, 429 |
| /auth/login | POST | Public, 5/15min | 200 TokenPair | 400, 401, 429 |
| /auth/refresh | POST | Public, 20/min | 200 TokenPair | 400, 401, 429 |
| /auth/logout | POST | Any user | 204 — | 401 |
| /auth/me | GET | Any user | 200 User | 401 |
| /restaurants | GET | Public | 200 `Page<Restaurant>` | 400 (bad query) |
| /restaurants/:id | GET | Public | 200 Restaurant | 404 |
| /restaurants/:id/dishes | GET | Public | 200 `Page<Dish>` | 404 |
| /restaurants/:id/orders | GET | restaurant(owner), staff | 200 `Page<Order>` | 401, 403, 404 |
| /restaurants | POST | Any user | 201 Restaurant | 400, 401 — **no role check, §7.5** |
| /restaurants/:id/image | POST | restaurant(owner), staff | 201 Restaurant | 401, 403, 413, 422 |
| /dishes | GET | Public | 200 `Page<Dish>` | 400 |
| /dishes/:id | GET | Public | 200 Dish | 404 |
| /dishes | POST | Any user | 201 Dish | 400, 401, 404 — **no role check, §7.6** |
| /dishes/:id | PATCH | restaurant(owner), staff + DishPolicy | 200 Dish | 400, 401, 403, 404 |
| /dishes/:id/image | POST | restaurant(owner), staff | 201 Dish | 401, 403, 404, 413, 422 |
| /orders | GET | Any user (filtered) | 200 `Page<Order>` | 401 |
| /orders/:id | GET | Policy: read | 200 Order | 401, 404 |
| /orders | POST | Any user | 201 Order | 400, 401 — **no role check, §7.6** |
| /orders/:id/status | PATCH | courier(assigned), restaurant(owner), staff + policy + TRANSITIONS | 200 Order | 401, 403, 404, 409 |
| /orders/:id | DELETE | Policy: cancel | 204 — | 401, 404, 409 |
| /support-messages | POST | Any user | 201 Message | 400, 401 |
| /support-messages | GET | staff | 200 `Page<Message>` | 401, 403 |
| /dev/block, /dev/block-worker | GET | Public, **non-prod only** | 200 | module absent in production |

Checked against `docs/api-standard.md`: every collection returns
`Page<T>`; creates return 201 + `Location`; deletes return 204; money
is santim; stranger resources answer 404. The remaining deviations are
in §7, not in the shapes.

**Missing, by resource:** `DELETE /users/:id` (account deletion —
declared out of scope in §1), `GET /orders/:id/receipt` (out of scope,
§1), payments (out of scope, §1).

## 4. Architecture

```text
  HTTP / WebSocket          controllers, gateway — translate in, DTO out
        │                        no business rules
        ▼
  Application               services — the rules, no HTTP knowledge
        │
        ▼
  Domain                    entities, OrderPolicy, TRANSITIONS — pure
        │
        ▼
  Infrastructure            repositories, STORAGE, MAILER, AI, BullMQ queues
                           interfaces here; fakes/reals behind tokens
```

Calls go downwards only. The module graph (who imports whom) is in
`docs/architecture.md` — it is acyclic; cross-module facts travel as
events or queue jobs, never imports. `app.module.ts`'s providers block
is the executable version of this picture.

## 5. Cross-cutting concerns

| Concern | Mechanism | One sentence |
|---|---|---|
| Authentication | global `JwtAuthGuard`, `@Public()` opt-out | every route needs a token unless it says otherwise |
| Authorisation | `@Roles` at the route; `OrderPolicy`/`RestaurantPolicy`/`DishPolicy` guards for ownership | roles decide the door, policies decide the room |
| Validation | global `ValidationPipe`, whitelist + forbidNonWhitelisted | undeclared fields are rejected, not ignored |
| Errors | `AllExceptionsFilter`, one shape + `requestId` | every failure looks identical to a client |
| Logging | pino-http, redaction paths, request-id middleware | one structured line per request, no secrets |
| Configuration | `src/config/env.ts`, Joi at boot | a missing variable stops the process starting |
| Rate limiting | `ThrottlerGuard` 600/min global; auth routes stricter | login is 5/15min, register 3/hr |
| Async work | BullMQ queues for durable jobs; EventEmitter for pushes | if losing it matters, it is a queue job |

Absent, deliberately: caching, metrics/tracing, and a health check
deeper than `/health` — acceptable at this scale; noted for Module 7.

## 6. Decisions

### D1 — Money is integer santim
Floating point cannot represent 0.1. Every money field is `*Santim`;
formatting happens once, at the edge (`formatEtb`). Consequence: DTOs
and responses carry integers — clients must not treat them as decimals.
Status: accepted.

### D2 — A stranger's resource returns 404, not 403
403 confirms the id exists. `OrderPolicyGuard` answers 404 for foreign
orders; restaurant/dish resources are public entities so their policy
failures are honestly 403. Consequence: debugging a permission bug shows
"not found" — the real reason is in the logs. Status: accepted.

### D3 — Persistence sits behind repository interfaces
Five `*_REPOSITORY` tokens, in-memory today, PostgreSQL in Module 5.
Services never know which. Consequence: `npm run seed` and every test
target the interface; the swap is a provider change, not a rewrite.
Status: accepted — paying off since Day 55.

### D4 — A failed notification is retried, not lost
Queue producers fall back to inline send when Redis is down, and BullMQ
retries with backoff. Consequence: a Redis outage degrades latency, not
correctness — but the fallback path is less tested than the queue path.
Status: accepted.

### D5 — No payments integration
Order totals are computed and stored; nothing charges a card or verifies
a TeleBirr payment. Consequence: `telebirrPhone` is a string, not a
verified instrument — receipts and refunds do not exist. Revisit if the
product ever takes real money. Status: accepted (scope).

## 7. Known divergences — the Day 72–74 plan

Merged with `GAPS.md` and ordered by what a reviewer notices first.
Type: **divergence** = code disagrees with this document;
**gap** = documented absence.

| # | Item | Type | Day | Why it matters |
|---|---|---|---|---|
| 1 | ~~Order total is client-supplied — `OrdersService.create` stores `dto.totalSantim`; the DTO comment claims it is "computed from lines" but nothing computes it~~ **fixed Day 72** — total is lines + area fee, computed in the service | ~~divergence~~ | ~~72~~ | a client could order 500g of Doro Wat for 1 santim |
| 2 | ~~`OrderLine` has no `unitPriceSantim` — lines store `dishId`+`quantity` only, so a price change silently rewrites history~~ **fixed Day 72** — price snapshotted at order time | ~~divergence~~ | ~~72~~ | receipts now stay true across menu edits |
| 3 | ~~No check that line dishes belong to `order.restaurantId` — an order can span two kitchens~~ **fixed Day 72** — dish lookup is scoped to the order's restaurant | ~~divergence~~ | ~~72~~ | one validation pass closed rows 1–3 together |
| 4 | ~~`GET /restaurants/:id/orders` has no `@Roles` — any authenticated user lists a restaurant's orders~~ **fixed Day 72** — `CheckRestaurantPolicy("viewOrders")`, restaurant owner + staff only | ~~gap (GAPS #2)~~ | ~~72~~ | the most visible hole is closed |
| 5 | ~~`POST /auth/{login,refresh,logout}` return 201; token issuance is not resource creation — convention is 200~~ **fixed Day 72** — login/refresh 200, logout 204 | ~~divergence~~ | ~~72~~ | collection updated with the new codes |
| 6 | `POST /restaurants` and `POST /dishes` have no role/policy check — any authenticated user (a customer!) can create restaurants and dishes | divergence | 73 | write access to the catalogue is wide open |
| 7 | `POST /orders` accepts any role — couriers and staff can place orders as customers | divergence | 73 | same guard pass as #6 |
| 8 | ~~No `PATCH /dishes/:id` — a restaurant cannot edit a price or description~~ **fixed Day 72** — `UpdateDishDto` + `CheckDishPolicy("manage")` | ~~gap~~ | ~~72~~ | pulled forward from Day 73; menu management is no longer create-only |
| 9 | `SupportMessage` has no `userId` — submissions are anonymous; the ER diagram's `User─<SupportMessage` link is aspirational | divergence | 73 | cannot answer "who reported this"; schema decision for Module 5 |
| 10 | ~~`GET /support-messages` returns `Message[]`, not `Page<Message>` — the only collection breaking the Day 56 standard~~ **fixed Day 72** — returns `Page<Message>` | ~~divergence~~ | ~~72~~ | every collection now returns the same shape |
| 11 | Rate limits are per-process (in-memory throttler) | gap (GAPS #3) | 74 | accepted for single instance; document, do not fix |
| 12 | Orphan sweep untested above ~50 files | gap (GAPS #5) | 74 | accepted; note in demo if asked |
| 13 | No database — in-memory repositories | gap (GAPS #1) | — | Module 5 by design; not a Day 72–74 task |

Day 72 closed rows 1–5, 8 and 10 (seven items, six commits — PATCH
/dishes pulled forward from Day 73). What remains for Day 73 is rows
6–7 (one guard-decorator pass over the catalogue/order create routes)
and row 9 (a schema decision, not a code fix); rows 11–13 are accepted
gaps. The status machine also moved from `ALLOWED_TRANSITIONS` to
`orders/transitions.ts` with per-move roles and a 25-case spec.
