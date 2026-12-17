import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { BullModule } from "@nestjs/bullmq";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { OrdersGateway } from "./orders.gateway";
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
    // Producer side of the notifications queue. NotificationsModule is
    // imported only for the queue-outage fallback send — acyclic:
    // notifications knows orders by payload, never by import.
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
