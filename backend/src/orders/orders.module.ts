import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { BullModule } from "@nestjs/bullmq";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { OrdersGateway } from "./orders.gateway";
import { OrderEventsListener } from "./order-events.listener";
import { InMemoryOrderRepository, ORDER_REPOSITORY } from "./order.repository";
import { WsAuthService } from "../common/ws/ws-auth.service";
import { OrderPolicy } from "../common/policies/order.policy";
import { QUEUES } from "../common/queues";
import { NotificationsModule } from "../notifications/notifications.module";
import { DishesModule } from "../dishes/dishes.module";

@Module({
  imports: [
    // WsAuthService verifies the same access token HTTP does — same
    // secret, same algorithm, different arrival point (the handshake).
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow("JWT_ACCESS_SECRET"),
      }),
    }),
    // BullModule.registerQueue + NotificationsModule feed
    // OrderEventsListener — the queue side of the order events. The
    // service itself imports neither: it emits facts only.
    BullModule.registerQueue({ name: QUEUES.notifications }),
    NotificationsModule,
    // DISH_REPOSITORY so create() can price lines against the same menu
    // instance DishesService writes to — exported, never duplicated.
    DishesModule,
  ],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    OrdersGateway,
    OrderEventsListener,
    WsAuthService,
    OrderPolicy,
    {
      provide: ORDER_REPOSITORY,
      useClass: InMemoryOrderRepository,
    },
  ],
  exports: [OrdersService],
})
export class OrdersModule {}
