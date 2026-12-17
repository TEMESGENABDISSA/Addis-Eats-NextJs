import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Logger, UsePipes, ValidationPipe } from "@nestjs/common";
import { WsException } from "@nestjs/websockets";
import { OnEvent } from "@nestjs/event-emitter";
import { Server, Socket } from "socket.io";
import { OrdersService } from "./orders.service";
import { OrderPolicy, AuthUser } from "../common/policies/order.policy";
import { WsAuthService } from "../common/ws/ws-auth.service";
import { WatchOrderDto } from "./dto/watch-order.dto";
import { ORDER_EVENTS, DISH_EVENTS } from "../common/events";
import { Order } from "./order.types";
import { Dish } from "../dishes/dish.types";
import { env } from "../config/env";

// The wire contract — documented in docs/events.md. An id plus a
// timestamp: enough to update a badge or re-fetch. Never the whole order.
interface OrderStatusPayload {
  orderId: number;
  status: Order["status"];
  restaurantId: number;
  at: string; // ISO 8601
}

interface OrderPlacedPayload {
  orderId: number;
  restaurantId: number;
  area: string;
  totalSantim: number;
  at: string;
}

interface OrderCancelledPayload {
  orderId: number;
  restaurantId: number;
  at: string;
}

interface DishUpdatedPayload {
  dishId: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
  at: string;
}

function wsOrigin(): string {
  // The gateway's cors is a separate setting from main.ts — it does not
  // inherit Day 63's allow-list. Default-deny to the known frontend.
  const configured = env.WEB_ORIGIN || env.CORS_ORIGINS.split(",")[0]?.trim();
  return configured || "http://localhost:3000";
}

@WebSocketGateway({
  namespace: "/orders",
  cors: { origin: wsOrigin(), credentials: true },
})
export class OrdersGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() private readonly server!: Server;
  private readonly logger = new Logger(OrdersGateway.name);

  constructor(
    private readonly orders: OrdersService,
    private readonly policy: OrderPolicy,
    private readonly wsAuth: WsAuthService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const user = await this.wsAuth.fromHandshake(client);
    if (!user) {
      // No status codes here — an unauthenticated socket is simply refused.
      client.disconnect(true);
      return;
    }

    client.data.user = user;

    // Bounded rooms only: one per person, one per restaurant they work at.
    // Order rooms are unbounded, so clients ask for the one they watch.
    await client.join(`user:${user.id}`);
    if (user.roles.includes("restaurant") && user.restaurantId) {
      await client.join(`restaurant:${user.restaurantId}`);
    }
  }

  handleDisconnect(client: Socket): void {
    const user = client.data.user as AuthUser | undefined;
    // Rooms are server-side and die with the connection — nothing to clean.
    this.logger.log(
      `socket disconnected id=${client.id} user=${user?.id ?? "?"}`,
    );
  }

  // The global ValidationPipe applies to HTTP only — a gateway needs its
  // own on the handler, or WatchOrderDto is a type annotation enforcing
  // nothing.
  @SubscribeMessage("watchOrder")
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async watchOrder(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: WatchOrderDto,
  ): Promise<unknown> {
    // Messages can arrive before handleConnection's awaits finish — a
    // socket is not a request, so there is no middleware to serialize this.
    const user = client.data.user as AuthUser | undefined;
    if (!user) throw new WsException("Not authenticated");
    const order = await this.findOrderOrThrow(body.orderId);

    // Day 62's policy — unchanged; it knows nothing about sockets.
    // "Not found", not "not yours": a room name is not a permission.
    if (!this.policy.can(user, "read", order)) {
      throw new WsException("Not found");
    }

    await client.join(`order:${order.id}`);
    // NOTE: returning { event, data } makes Nest emit "event" to the
    // client instead of acking — the ack is a plain object.
    return { watching: true, orderId: order.id };
  }

  @SubscribeMessage("unwatchOrder")
  async unwatchOrder(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: WatchOrderDto,
  ) {
    await client.leave(`order:${body.orderId}`);
    return { watching: false, orderId: body.orderId };
  }

  // The service emits facts; listeners decide delivery. The gateway never
  // appears in OrdersService — no circular dependency, and the service
  // stays testable without a socket in the spec file.
  @OnEvent(ORDER_EVENTS.placed)
  handleOrderPlaced(order: Order): void {
    const payload: OrderPlacedPayload = {
      orderId: order.id,
      restaurantId: order.restaurantId,
      area: order.area,
      totalSantim: order.totalSantim,
      at: new Date().toISOString(),
    };
    this.server
      .to(`restaurant:${order.restaurantId}`)
      .emit("order.placed", payload);
  }

  @OnEvent(ORDER_EVENTS.statusChanged)
  handleStatusChanged(order: Order): void {
    const payload: OrderStatusPayload = {
      orderId: order.id,
      status: order.status,
      restaurantId: order.restaurantId,
      at: new Date().toISOString(),
    };
    this.server.to(`order:${order.id}`).emit("order.status", payload);
    this.server
      .to(`restaurant:${order.restaurantId}`)
      .emit("order.status", payload);
  }

  @OnEvent(ORDER_EVENTS.cancelled)
  handleOrderCancelled(order: Order): void {
    const payload: OrderCancelledPayload = {
      orderId: order.id,
      restaurantId: order.restaurantId,
      at: new Date().toISOString(),
    };
    this.server.to(`order:${order.id}`).emit("order.cancelled", payload);
    this.server
      .to(`restaurant:${order.restaurantId}`)
      .emit("order.cancelled", payload);
  }

  // A menu change is the kitchen's business: it goes to that restaurant's
  // room only — never broadcast, never to customers (Day 73's channel
  // table). Rides the /orders namespace because that is where the
  // restaurant room already lives; the kitchen tablet holds one socket.
  @OnEvent(DISH_EVENTS.updated)
  handleDishUpdated(dish: Dish): void {
    const payload: DishUpdatedPayload = {
      dishId: dish.id,
      restaurantId: dish.restaurantId,
      name: dish.name,
      priceSantim: dish.priceSantim,
      at: new Date().toISOString(),
    };
    this.server
      .to(`restaurant:${dish.restaurantId}`)
      .emit("dish.updated", payload);
  }

  private async findOrderOrThrow(id: number): Promise<Order> {
    try {
      return await this.orders.findOne(id);
    } catch {
      // Domain errors carry no status code — collapse everything to the
      // same refusal so existence is never confirmed.
      throw new WsException("Not found");
    }
  }
}
