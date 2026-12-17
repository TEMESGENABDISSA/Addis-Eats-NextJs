# Integration Audit — Day 70

Run `bash scripts/audit.sh` from `backend/` to reproduce every count.
Counts are candidates; each hit was judged. Non-zero rows that remain
are decisions, noted in the last column.

| Check | Before | After | Note |
|---|---|---|---|
| `process.env` reads outside config | 15 | 0 | All moved to `src/config/env.ts` — Joi-validated once at boot. `ConfigService` consumers unchanged (same `.env`, same values). |
| `console.log` in `src/` | 2 | 1 | Bootstrap and gateway-disconnect now use `Logger`. The one kept is `src/seed/seed.ts` — CLI output *is* the product of a seed script. |
| `TODO` / `FIXME` / `XXX` | 0 | 0 | — |
| `ApiKeyGuard` / dead auth code | 0 | 0 | Day 61's guard was already gone. `x-api-key` survives only as a pino *redact* path — kept on purpose. |
| `forwardRef` | 0 | 0 | Module graph is acyclic; communication is events/queues, not cycles. |
| Unregistered exception filters | 1 | 0 | `DomainErrorFilter` was defined but never registered — `AllExceptionsFilter` (`@Catch()`) already translates the same domain errors. File deleted; one error shape remains. |
| `localhost` literals in `src/` | 5 | 6 | All remaining hits are *defaults inside config* (`env.ts` schema defaults, gateway/notifications fallbacks that mirror them) plus the bootstrap log line. No literal decides behaviour outside the config module. |
| ETB/money formatting | 3 sites | 1 helper | `formatEtb` in `notifications/templates.ts` is the single formatter; templates consume it. |
| Validation pipe location | `main.ts` (`useGlobalPipes`) | `app.module.ts` (`APP_PIPE`) | The whole cross-cutting pipeline now reads in one providers block. |
| `.env.example` completeness | 10 keys | 19 keys | Every key the Joi schema reads is documented, with generation hints for the JWT secrets. |
| Error shapes | 2 filters defined | 1 registered | See above — the second was dead code, not a second shape. WS errors use `WsException` per `docs/events.md`. |
| Route inventory | uncounted | 25 HTTP + WS `/orders` | Counted from controller decorators; listed in `docs/architecture.md`. |

## Contradictions reviewed (kept, deliberately)

- **404 vs 403**: order-scoped refusals answer 404 (don't confirm the
  resource exists — Day 62); role failures answer 403. Both are
  `HttpException`s through the one filter. Documented in
  `docs/api-standard.md`.
- **WS errors**: `WsException` messages, not the HTTP error envelope —
  sockets have no status codes; the contract is in `docs/events.md`.
- **`APP_URL` fallback**: `notifications.service.ts` keeps a
  `?? "http://localhost:3000"` fallback identical to the schema default,
  because `ConfigService` reads `process.env` (no Joi defaults applied).
  Same value, harmless duplication — noted, not worth a second config path.
