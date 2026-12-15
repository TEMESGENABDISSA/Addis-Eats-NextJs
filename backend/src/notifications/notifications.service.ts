import { Injectable, Inject } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Order, OrderStatus } from "../orders/order.types";
import { UsersService } from "../users/users.service";
import { DishesService } from "../dishes/dishes.service";
import {
  RestaurantRepository,
  RESTAURANT_REPOSITORY,
} from "../restaurants/restaurants.repository";
import { MAILER, MailerService, SendMailInput, maskEmail } from "./mailer.interface";
import { renderTemplate, formatEtb } from "./templates";

interface ComposedMail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const STATUS_COPY: Record<OrderStatus, { headline: string; body: string }> = {
  PENDING: {
    headline: "Order received",
    body: "We have received your order and the restaurant has been notified.",
  },
  PREPARING: {
    headline: "Your food is being prepared",
    body: "The restaurant has started preparing your order.",
  },
  ON_THE_WAY: {
    headline: "Your order is on its way",
    body: "A courier is bringing your order to you now.",
  },
  DELIVERED: {
    headline: "Order delivered",
    body: "Your order has been delivered. Enjoy your meal!",
  },
  CANCELLED: {
    headline: "Order cancelled",
    body: "Your order has been cancelled. If you were charged, the amount will be refunded.",
  },
};

@Injectable()
export class NotificationsService {
  // Day 57's idempotency key applied to a side effect: the key encodes the
  // rule — a confirmation once ever, a status mail once per transition.
  private readonly sent = new Set<string>();

  constructor(
    @Inject(MAILER) private readonly mailer: MailerService,
    private readonly users: UsersService,
    private readonly dishes: DishesService,
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurants: RestaurantRepository,
    private readonly config: ConfigService,
    @InjectPinoLogger() private readonly logger: PinoLogger,
  ) {}

  // Called by the notifications worker (Day 68) — and by OrdersService's
  // fallback path when Redis is unreachable. The `sent` set is the
  // idempotency mark: at-least-once delivery means a job can run twice,
  // and the second run must send nothing.
  async sendOrderConfirmation(order: Order): Promise<void> {
    await this.deliver(`order-confirmed:${order.id}`, () =>
      this.composeConfirmation(order),
    );
  }

  async sendOrderStatusChanged(order: Order, status?: OrderStatus): Promise<void> {
    const effective = status ?? order.status;
    await this.deliver(`order-status:${order.id}:${effective}`, () =>
      this.composeStatusChanged(order, effective),
    );
  }

  private async deliver(
    key: string,
    build: () => ComposedMail | null,
  ): Promise<void> {
    if (this.sent.has(key)) return;
    try {
      const msg = build();
      if (!msg) return;
      await this.mailer.send({ ...msg, idempotencyKey: key });
      this.sent.add(key);
      this.logger.info(
        { orderId: key, to: maskEmail(msg.to) },
        "Notification sent",
      );
    } catch (e) {
      // Should not happen now that sends run inside a queue job — the
      // throw is what BullMQ retries on. Logged anyway: a job that
      // exhausts its attempts lands in the failed set for a human.
      this.logger.error({ err: e, key }, "Notification send failed");
      throw e;
    }
  }

  // The recipient is the customer on the order — never an address from
  // the request body (Day 62's ownership question, applied to mail).
  private recipientFor(order: Order): string | null {
    const user = this.users.findById(order.customerId);
    if (!user) {
      this.logger.warn(
        { orderId: order.id, customerId: order.customerId },
        "No user for order — notification skipped",
      );
      return null;
    }
    return user.email;
  }

  private contextFor(order: Order) {
    const restaurant = this.restaurants.byId(order.restaurantId);
    return {
      id: order.id,
      customer: order.customerName,
      restaurantName: restaurant?.name ?? `Restaurant #${order.restaurantId}`,
      area: order.area,
      totalSantim: order.totalSantim,
      appUrl: this.config.get<string>("APP_URL") ?? "http://localhost:3000",
    };
  }

  private composeConfirmation(order: Order): ComposedMail | null {
    const to = this.recipientFor(order);
    if (!to) return null;

    const ctx = this.contextFor(order);
    const lines = order.lines.map((l) => {
      const dish = this.dishes.findOne(l.dishId);
      return {
        quantity: l.quantity,
        name: dish.name,
        priceSantim: dish.priceSantim * l.quantity,
      };
    });
    const data = { ...ctx, lines };

    return {
      to,
      subject: `Your ${ctx.restaurantName} order is confirmed — ${formatEtb(order.totalSantim)}`,
      html: renderTemplate("order-confirmed.hbs", data),
      text: renderTemplate("order-confirmed.txt", data),
    };
  }

  private composeStatusChanged(order: Order, status: OrderStatus): ComposedMail | null {
    const to = this.recipientFor(order);
    if (!to) return null;

    const copy = STATUS_COPY[status];
    const data = { ...this.contextFor(order), ...copy };

    return {
      to,
      subject: `Order #${order.id} — ${copy.headline}`,
      html: renderTemplate("order-status.hbs", data),
      text: renderTemplate("order-status.txt", data),
    };
  }
}
