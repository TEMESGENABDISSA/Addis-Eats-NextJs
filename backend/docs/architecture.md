# Architecture — Addis Eats API

Day 70 inventory: every cross-cutting concern, the file that owns it,
the module graph, and the answers a reviewer asks first.

## Inventory

| Concern | What exists | Owned by |
|---|---|---|
| Resources | restaurants, dishes, orders, users, support messages | `src/{restaurants,dishes,orders,users,support}` |
| Validation | class-validator DTOs + one strict global pipe | `src/*/dto`, `APP_PIPE` in `app.module.ts` |
| Errors | one filter, one shape `{statusCode,message,path,timestamp,requestId}` | `src/common/filters/all-exceptions.filter.ts` |
| Logging | pino HTTP logs, request-id middleware, redaction, loop-lag monitor | `app.module.ts`, `src/common/{middleware,interceptors,loop-lag.monitor.ts}` |
| Docs | Swagger UI + OpenAPI export, gated by `NODE_ENV` | `src/main.ts` |
| Authentication | argon2 hashing, JWT access (15m) + rotating refresh | `src/auth`, `src/users` |
| Authorisation | global guards: JWT → roles → per-resource policy objects | `src/auth/guards`, `src/common/{guards,policies}` |
| Security | helmet CSP, explicit CORS origins, throttler, 100kb body limit | `src/main.ts`, `app.module.ts` |
| Storage | `STORAGE` interface, local disk + sharp image pipeline | `src/storage` |
| Notifications | `MAILER` interface (console/SMTP), handlebars templates, queue | `src/notifications`, `src/jobs/notifications.processor.ts` |
| Real-time | socket.io gateway, bounded rooms, in-process event bus | `src/orders/orders.gateway.ts`, `src/common/events.ts` |
| AI | `AI` token, deterministic fake / OpenAI, prompt files | `src/ai` |
| Jobs | BullMQ: notifications, ai-triage, maintenance queues + weekly cron | `src/jobs`, `src/common/queues.ts` |
| Config | one Joi-validated module; nothing reads `process.env` elsewhere | `src/config/env.ts` |
| Tests | Postman collection + Newman runner + Jest policy specs | `postman/`, `scripts/`, `src/**/*.spec.ts` |

## Module graph

Arrows point one way; nothing points back up. No `forwardRef` anywhere —
cross-module facts travel as events (`EventEmitterModule`) or queue jobs
(`BullModule`), never as circular imports.

```
AppModule
├── ConfigModule (global)          env validation lives in src/config/env.ts
├── LoggerModule (global, pino)    redaction paths configured once
├── ThrottlerModule (global guard) 600/min ceiling; auth routes override per-route
├── EventEmitterModule             in-process facts (order.status.changed …)
├── BullModule (global connection) Redis; producers fall back inline if down
├── ServeStaticModule               /static → UPLOAD_DIR (public images only)
├── ScheduleModule (via JobsModule) @Cron weekly orphan sweep
│
├── AuthModule ────────► UsersModule, Passport, JwtModule(async: JWT_ACCESS_SECRET)
├── UsersModule ───────► USER_REPOSITORY (in-memory)
├── OrdersModule ──────► JwtModule(ws auth), BullMQ(notifications), NotificationsModule
│   └── (providers) OrdersGateway, WsAuthService, OrderPolicy, ORDER_REPOSITORY
├── NotificationsModule ► UsersModule, DishesModule; MAILER (console|smtp),
│   │                      RESTAURANT_REPOSITORY (self-provided — avoids cycle)
│   └── listens on events, sends via queue-or-inline
├── RestaurantsModule ─► DishesModule, OrdersModule, StorageModule
├── DishesModule ──────► StorageModule
├── SupportModule ─────► AiModule, BullMQ(ai queue)
├── JobsModule ────────► ScheduleModule.forRoot, BullMQ(maintenance),
│   │                    OrdersModule, NotificationsModule, SupportModule,
│   │                    DishesModule, RestaurantsModule, StorageModule
└── DevModule ─────────► non-production only (/api/dev/block*)
```

## Route inventory

25 HTTP endpoints across 7 controllers + the `/orders` WebSocket
namespace. Public routes are the exception, marked `@Public()`:
`POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`,
`GET /health`. Everything else requires a bearer token; roles and
ownership are enforced by the global guard chain in `app.module.ts`.
Swagger UI at `/docs` in non-production; `GET /docs-json` always
available for `EXPORT_OPENAPI`.

## The six answers

1. **How many endpoints?** 25 HTTP + WS. `npm run start` logs every
   `Mapped {...} route` line; Swagger `/docs` lists them.
2. **Which are public?** The four `@Public()` routes above — the
   *absence* of the decorator is the default-deny rule.
3. **What does an error look like?** One shape from
   `AllExceptionsFilter`: `{statusCode, message, path, timestamp,
   requestId}`. WS errors are `WsException` strings — contract in
   `docs/events.md`.
4. **What does a request log contain?** pino-http line with
   `req.id` (= `x-request-id`), method, url, status, duration; auth
   headers, passwords, phones and tokens are redacted.
5. **What if Redis is down?** Producers (`OrdersService`,
   `SupportService`) catch queue failures and run the work inline —
   degraded latency, never a failed request. Workers simply idle.
6. **What runs on a clock?** One `@Cron` — the weekly orphan-upload
   sweep, which only *enqueues*; the BullMQ worker does the deleting.
   Plus the loop-lag monitor's interval histogram.
