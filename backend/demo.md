# Demo script — eight things in under ten minutes

Everything below was run against `npm run start:dev` on a fresh clone
with Redis up. Commands assume `cd backend` and `localhost:3001`.

**Before you start** (60 seconds, not counted):

```bash
npm ci && npm run build && npm run seed
redis-server --port 6379 --save '' --appendonly no   # or docker compose up -d redis
npm run start:dev
```

Login is throttled at 5 per 15 minutes — the demo uses four accounts
(customer, restaurant, customer2, staff). If you have been testing,
restart the API first or you will hit 429s mid-demo.

## 1. A stranger can use the API from `/docs` alone

Open `http://localhost:3001/docs`, click **Authorize**, paste a token
(step 2), then *Try it out* on `GET /restaurants`. Every request body
shows real examples, every secured route carries the bearer lock, and
the failure codes (400/401/403/404/409/413/422/429) are on the route.
The same document is committed as `openapi.json`.

## 2. Login returns a token pair

```bash
curl -s -X POST localhost:3001/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"customer@addiseats.et","password":"password123"}'
```

Save `accessToken` as `$T` (short-lived) — `refreshToken` rotates on
`POST /auth/refresh`. Password `password123` for every seeded account
(see README §Accounts).

## 3. The catalogue is public, money is santim

```bash
curl -s "localhost:3001/api/v1/restaurants?area=Bole" -H "authorization: Bearer $T"
curl -s localhost:3001/api/v1/restaurants/1/dishes -H "authorization: Bearer $T"
```

`priceSantim: 32000` is 320.00 ETB — integers end to end, formatted once
at the edge (decision D1). No token needed; these routes are `@Public()`.

## 4. The server computes the total — the client cannot lie

```bash
curl -s -X POST localhost:3001/api/v1/orders \
  -H "authorization: Bearer $T" -H 'content-type: application/json' \
  -d '{"customerName":"Almaz Bekele","area":"Bole","restaurantId":1,
       "totalSantim":1,
       "lines":[{"dishId":1,"quantity":2},{"dishId":8,"quantity":1}]}'
```

We send `totalSantim: 1`. The response says `83000` — 2×32000 + 15000 +
the 4000 Bole fee — and each line carries a `unitPriceSantim` snapshot,
so a later menu price change cannot rewrite this receipt. `Location:
/api/v1/orders/{id}` comes back in the headers — save that id as
`$OID`; steps 5 and 6 use it (on a fresh seed it will not be 15).

## 5. The status machine allows five moves and refuses the rest

```bash
# as restaurant@addiseats.et (owns restaurant 1)
RTOK=…   # same login call, restaurant@addiseats.et
curl -s -X PATCH localhost:3001/api/v1/orders/$OID/status \
  -H "authorization: Bearer $RTOK" -H 'content-type: application/json' \
  -d '{"status":"PREPARING"}'        # legal: 200
curl -s -X PATCH localhost:3001/api/v1/orders/$OID/status \
  -H "authorization: Bearer $RTOK" -H 'content-type: application/json' \
  -d '{"status":"DELIVERED"}'        # illegal: 409
```

`PREPARING → DELIVERED` skips the courier, so the `TRANSITIONS` table in
`src/orders/transitions.ts` answers 409 — one lookup, one spec file
with 25 cases. DELIVERED and CANCELLED are terminal.

## 6. Access control: 404 for strangers' orders, 403 for wrong restaurants

```bash
# customer2@addiseats.et reads the order placed in step 4
curl -s localhost:3001/api/v1/orders/$OID -H "authorization: Bearer $T2"
# → 404 "Order {id} not found" — the id's existence is not confirmed (D2)

# restaurant@ (owns restaurant 1) lists restaurant 2's orders
curl -s localhost:3001/api/v1/restaurants/2/orders -H "authorization: Bearer $RTOK"
# → 403 "Insufficient permissions for this restaurant"
```

Restaurants and dishes are public entities, so their refusals are
honest 403s; orders are private, so a stranger gets 404. Same rule,
different answer, on purpose. `scripts/authz-matrix.mjs` proves all 57
route×role cells: `npm run test:matrix`.

## 7. A support message is triaged by a queue, not the request

```bash
curl -s -X POST localhost:3001/api/v1/support-messages \
  -H "authorization: Bearer $T" -H 'content-type: application/json' \
  -d '{"text":"My order is late, call me on 0911223344 or a@b.com"}'
# → 201 immediately; the AI call happens in the ai-queue worker

curl -s localhost:3001/api/v1/support-messages -H "authorization: Bearer $STOK"
# → status:"done", category:"ACCOUNT", urgency:"LOW" (staff token)
```

The phone number and email never reach the model — `stripPii` rewrites
them to `[phone]`/`[email]` before the prompt. If Redis is down the job
falls back to inline classification; if the model returns garbage the
DTO validator lands it on OTHER/LOW for a human.

## 8. One request, one id, every log line

```bash
curl -s -H "x-request-id: demo-trace-1" localhost:3001/api/v1/health -o /dev/null
# in the start:dev terminal:
grep demo-trace-1 dev-server.log
```

The same id appears in the pino request log, the `LoggingInterceptor`
line and the "request completed" record — and `authorization` shows as
`[redacted]`. Error responses echo it as `requestId` too, so a client
can quote the exact line a support ticket needs.

## The written proof (not part of the ten minutes)

```bash
npm test               # 49 Jest specs — policies, transitions, services
npm run test:api       # Newman collection: 53 requests, 73 assertions
npm run test:matrix    # 57 authorisation cells
npm run test:attack    # the Day 63 attack list, re-run live
```

Design decisions live in `DESIGN.md` (§6), honest absences in
`GAPS.md`, the dated security audit in `SECURITY.md`.
