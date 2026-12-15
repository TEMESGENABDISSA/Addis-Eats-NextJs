import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { OrdersGateway } from "./orders.gateway";
import { InMemoryOrderRepository, ORDER_REPOSITORY } from "./order.repository";
import { WsAuthService } from "../common/ws/ws-auth.service";
import { OrderPolicy } from "../common/policies/order.policy";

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
