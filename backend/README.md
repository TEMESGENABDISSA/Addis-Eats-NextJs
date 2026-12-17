# Addis Eats API

NestJS REST + WebSocket API for the Addis Eats food-delivery service:
restaurants and menus, orders across a five-state status machine,
JWT auth with rotating refresh tokens, role/ownership authorisation,
image uploads, templated notifications, socket.io order updates, an
AI support-triage queue and a Postman regression suite. Money is
integer santim; phone numbers are TeleBirr format.

## Requirements

- Node.js 20+
- Redis 7+ (for the BullMQ queues — the API still boots without it and
  degrades to inline work, but queues need it)
- That is all. No database: repositories are in-memory behind interfaces
  (see Known gaps).

## Getting started

```bash
cd backend
npm ci
cp .env.example .env
# fill in JWT_ACCESS_SECRET and JWT_REFRESH_SECRET — generate each with:
#   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# start Redis however you run it locally, e.g.:
redis-server --daemonize yes        # or: docker compose up -d redis

npm run build
npm run seed          # verifies/extends the demo dataset (idempotent)
npm run start:dev     # http://localhost:3001/api/v1
```

The repositories self-seed on boot regardless, so `npm run seed` is a
verification step today and becomes authoritative when Module 5 swaps
in PostgreSQL — the script is written against the repository
interfaces and does not change.

## Accounts

Every seeded account uses password `password123`.

| Email | Role | Notes |
|---|---|---|
| `customer@addiseats.et` | customer | owns most seed orders |
| `customer2@addiseats.et` | customer | second customer — ownership tests need two |
| `courier@addiseats.et` | courier | |
| `restaurant@addiseats.et` | restaurant | `restaurantId: 1` |
| `staff@addiseats.et` | staff | admin access |

## Testing

```bash
npm test             # Jest — policy/service unit specs
npm run test:api     # Newman — the Postman collection, exit 0 on green
npm run test:matrix  # 57 route×role cells against the live API
npm run test:attack  # Day 63's attack list + 3 new, re-run live
```

`test:api` needs the API **and** Redis running. It uses
`postman/local.postman_environment.json` if present (gitignored — copy
`local.postman_environment.example.json` to create it) and falls back
to the committed example otherwise. `TEST_PASSWORD` overrides the
seed password for CI. Results land in `reports/api-tests.html`.

The throttle is in-memory and keyed per route: the login budget is
5/15 min **per script**. `test:matrix` spends 5 logins and
`test:attack` spends ~10 on purpose — run them after `test:api`, or
restart the API (`taskkill` the :3001 listener, `npm run start:dev`)
between runs. A warm throttle shows up as unexpected 429s, not as a
code regression.

## API documentation

- Swagger UI: `http://localhost:3001/docs` (non-production only)
- OpenAPI JSON: always at `/docs-json`; `EXPORT_OPENAPI=1 npm run start`
  writes `openapi.json` and exits
- Conventions: `docs/api-standard.md`, `docs/events.md`,
  `docs/architecture.md`
- Demo script: `demo.md` — eight steps, under ten minutes, every
  command verified against a fresh clone

## Architecture

`docs/architecture.md` has the full inventory, the module graph and the
route list. In one paragraph: `app.module.ts` wires the globals
( throttler → JWT → roles/policies guards, logging + timeout
interceptors, one exception filter, one strict validation pipe );
feature modules talk through repository interfaces, an in-process event
bus for real-time pushes, and BullMQ queues for work that must survive
a restart. `src/config/env.ts` is the only file allowed to read
`process.env` — it validates everything at boot.

## Decisions

- **404 over 403 for foreign resources** — an order you cannot see
  answers "not found" so the API never confirms it exists (Day 62).
- **Integer santim everywhere** — no floats touch money (Day 52).
- **ISO-8601 UTC timestamps**, `Page<T>` for every list endpoint.
- **Catch-and-log over failing the request** — queue producers fall
  back to inline work when Redis is down (Day 68).
- **Fake AI by default** — `AI_PROVIDER=fake` is deterministic; real
  OpenAI requires an explicit opt-in and key.

## Known gaps

See `GAPS.md` — eight entries, each with a reason: no database yet,
no payments, per-user (not per-device) refresh revocation, in-memory
rate limits, anonymous support messages, pagination accepted but not
threaded on three nested routes, an untested-at-volume orphan sweep,
and one broadcast deliberately refused.
