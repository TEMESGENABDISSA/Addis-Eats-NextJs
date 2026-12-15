# Addis Eats API — Security Findings (Day 63)

Ten attacks from the Day 63 list, run against this API on localhost, plus two
of our own. Results recorded honestly — including the one place the deck's own
numbers disagreed with itself.

Environment: `npm run start:dev` (NODE_ENV=development) unless noted;
production check run with `NODE_ENV=production node dist/main` on :3002.

| # | Attack | Expected | Actual | OWASP |
|---|--------|----------|--------|-------|
| 1 | `GET /orders/1..500` with a customer token | 404 for strangers' orders | 11 × 200 (own orders only), 289 × 404, remainder 429 once the 600/min ceiling hit | API1 — held |
| 2 | `POST /auth/register` with `"roles": ["staff"]` | 400 naming the field | 400 `property roles should not exist` | API3 — held (two defences: `forbidNonWhitelisted` + explicit field assignment in services) |
| 3 | Six wrong logins in a row | 429 + `Retry-After` | `401 401 401 401 401 429`, `Retry-After: 899` | API6 — held |
| 4 | 5 MB JSON body | 413 | 413 `Payload too large` (was 500 before the exception filter learned middleware statuses — fixed) | API4 — held |
| 5 | `DELETE /orders/1` as a different customer | refused | 404 (existence hidden); owner cancelling own PENDING order gets 204 per Day 62 rules | API5 — held |
| 6 | `GET /orders` with no `Authorization` | 401 | 401 | API2 — held |
| 7 | Expired access token (signed correctly, `exp` in the past) | 401 | 401 | API2 — held |
| 7b | `alg: "none"` forged staff token | 401 | 401 — `algorithms: ["HS256"]` is pinned in the strategy | API2 — held |
| 8 | `GET /docs` with `NODE_ENV=production` | 404 | 404 (Swagger only mounts outside production); 200 in dev | API8/9 — held |
| 9 | `OPTIONS` preflight from `https://evil.example` | not allowed | 204 with **no** `Access-Control-Allow-Origin`; `http://localhost:3000` gets the header | API8 — held |
| 10 | Malformed JSON body | clean error, no stack trace | 400 in the standard error shape (`statusCode/message/path/timestamp/requestId`); zero stack frames | API8 — held |
| 11 | NoSQL probe `{"email": {"$gt": ""}}` on login | rejected | 400 — `@IsEmail()`/`@IsString()` reject non-string types before they reach any store | API2/3 — held |
| 12 | `GET /restaurants` × 400 in one minute | fine | all 400 → 200 | API4 — held |

## What we changed today

- `helmet` on every response: HSTS, `X-Content-Type-Options`,
  `X-Frame-Options`, CSP tuned for a JSON API (Swagger UI needs
  `'unsafe-inline'` scripts in dev). `X-Powered-By` is gone.
- CORS restricted to `CORS_ORIGINS` (default `http://localhost:3000`),
  credentials + methods + headers stated, preflight cached 24 h.
  Never a wildcard — browsers refuse `*` + credentials anyway.
- `@nestjs/throttler`: global 600/min (`default`), per-route overrides —
  login 5/15 min, register 3/hour, refresh 20/min. `GET /health` is
  `@SkipThrottle()` + `@Public()` so load balancers survive.
- 429s carry `Retry-After` (and `X-RateLimit-*`), answered by the
  standard exception filter in the Day 58 error shape.
- Body parsers capped at 100 KB; `AllExceptionsFilter` now maps
  middleware errors (e.g. `entity.too.large`) to their real 4xx status
  instead of a misleading 500.
- `...dto` spreads replaced with explicit field assignment in
  restaurant and dish creation (mass-assignment defence in depth).
- `backend/.env.example` documents `CORS_ORIGINS` and `TRUST_PROXY`.

## Honest notes

- **Deck arithmetic conflict**: the deliverable says "global throttle of
  300 a minute" but checkpoint 3 fires 400 reads and expects them fine.
  300 would 429 the last 100. Chose **600/min** — still "hundreds per
  minute" — so both readings of the deck are satisfied. Login stays at
  5/15 min regardless.
- **Throttler keys on IP.** Behind the Module 7 proxy, set
  `TRUST_PROXY=1` or every customer shares the proxy's bucket.
  In-memory storage means N instances enforce N× the limit — Redis
  storage arrives with Module 7.
- **Revocation window stands**: a logged-out or demoted user's access
  token still works until `exp` (≤15 min). Documented on Day 61/62.
- **CORS is not access control** — it only stops browsers *reading*
  cross-origin responses. curl ignores it completely; the guards are
  what actually protect the data.
- **HTTPS is assumed, not implemented** — TLS is Module 7 (reverse
  proxy + Let's Encrypt). Until then, Bearer tokens are readable on
  the path; do not deploy this API on plain HTTP anywhere real.
