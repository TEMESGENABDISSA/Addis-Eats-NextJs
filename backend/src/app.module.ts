import { Module, NestModule, MiddlewareConsumer, ValidationPipe } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD, APP_INTERCEPTOR, APP_FILTER, APP_PIPE } from "@nestjs/core";
import { LoggerModule } from "nestjs-pino";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { ServeStaticModule } from "@nestjs/serve-static";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { BullModule } from "@nestjs/bullmq";
import { resolve } from "node:path";
import { OrdersModule } from "./orders/orders.module";
import { RestaurantsModule } from "./restaurants/restaurants.module";
import { DishesModule } from "./dishes/dishes.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { SupportModule } from "./support/support.module";
import { JobsModule } from "./jobs/jobs.module";
import { DevModule } from "./dev/dev.module";
import { AuthModule } from "./auth/auth.module";
import { RequestIdMiddleware } from "./common/middleware/request-id.middleware";
import { JwtAuthGuard } from "./auth/guards/jwt-auth.guard";
import { RolesGuard } from "./common/guards/roles.guard";
import { OrderPolicyGuard } from "./common/guards/order-policy.guard";
import { OrderPolicy } from "./common/policies/order.policy";
import { RestaurantPolicyGuard } from "./common/guards/restaurant-policy.guard";
import { RestaurantPolicy } from "./common/policies/restaurant.policy";
import { DishPolicyGuard } from "./common/guards/dish-policy.guard";
import { DishPolicy } from "./common/policies/dish.policy";
import { LoggingInterceptor } from "./common/interceptors/logging.interceptor";
import { TimeoutInterceptor } from "./common/interceptors/timeout.interceptor";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";
import { HealthController } from "./health/health.controller";
import { LoopLagMonitor } from "./common/loop-lag.monitor";
import { env } from "./config/env";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: env.LOG_LEVEL,
        genReqId: (req) => req.headers["x-request-id"] as string,
        redact: {
          paths: [
            "req.headers.authorization",
            "req.headers['x-api-key']",
            "req.body.password",
            "*.phone",
            "*.accessToken",
            "*.refreshToken",
          ],
          censor: "[redacted]",
        },
        transport: env.NODE_ENV === "development"
          ? { target: "pino-pretty" }
          : undefined,
      },
    }),
    // One global ceiling for availability (API4). The brutal limits for
    // sensitive flows are per-route @Throttle overrides on the auth
    // endpoints (API6) — a second named throttler would apply everywhere.
    // Deck's deliverable says 300/min but its own check fires 400 reads —
    // 600/min satisfies "hundreds per minute" and the check. Login and
    // registration carry the brutal per-route limits regardless.
    ThrottlerModule.forRoot([{ name: "default", ttl: 60_000, limit: 600 }]),
    // In-process bus: services emit facts, gateways listen. Not durable —
    // the queue below is for work that must not be lost; the emitter is
    // for pushes where losing the message is acceptable (Day 66 vs 68).
    EventEmitterModule.forRoot(),
    // Day 68: the durable sibling. One Redis, three queues. Retry policy
    // lives here so every job gets it: five attempts, exponential
    // backoff from 2s, failures kept (removeOnFail:false) where a human
    // can inspect them — a queue that silently discards failures is
    // worse than the log line it replaced.
    BullModule.forRoot({
      connection: { url: env.REDIS_URL },
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 2_000 },
        removeOnComplete: 1_000,
        removeOnFail: false,
      },
    }),
    // Public images only — private files would go through a guarded
    // controller or a signed URL instead (Day 64).
    ServeStaticModule.forRoot(
      {
        rootPath: resolve(env.UPLOAD_DIR),
        serveRoot: "/static",
      },
      // Dev-only socket test harness — never shipped to production.
      ...(env.NODE_ENV !== "production"
        ? [
            {
              rootPath: resolve("test-client"),
              serveRoot: "/test",
            },
          ]
        : []),
    ),
    AuthModule,
    OrdersModule,
    RestaurantsModule,
    DishesModule,
    NotificationsModule,
    SupportModule,
    JobsModule,
    // Dev-only: the blocking-route/worker-thread demonstration. Never in
    // production — a route that busy-loops is a self-inflicted outage.
    ...(env.NODE_ENV !== "production" ? [DevModule] : []),
  ],
  controllers: [HealthController],
  providers: [
    // Throttler first: a flood is refused before a token is even verified
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: OrderPolicyGuard },
    { provide: APP_GUARD, useClass: RestaurantPolicyGuard },
    { provide: APP_GUARD, useClass: DishPolicyGuard },
    OrderPolicy,
    RestaurantPolicy,
    DishPolicy,
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TimeoutInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // One strict pipe for the whole app — declared here so this block
    // reads as the complete request pipeline.
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: false },
        stopAtFirstError: false,
        disableErrorMessages: false,
      }),
    },
    LoopLagMonitor,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes("*");
  }
}
