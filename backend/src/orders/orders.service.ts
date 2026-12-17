import { Injectable, Inject, BadRequestException } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Order, Area, OrderStatus } from "./order.types";
import { OrderNotFoundError, InvalidTransitionError } from "./order.errors";
import { OrderRepository, ORDER_REPOSITORY } from "./order.repository";
import { FindOrdersQuery } from "./dto/find-orders.query";
import { Page } from "../common/page";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { ORDER_EVENTS } from "../common/events";
import { QUEUES, JOB_SCOPE } from "../common/queues";
import { NotificationsService } from "../notifications/notifications.service";
import {
  DISH_REPOSITORY,
  DishRepository,
} from "../dishes/dishes.repository";

// Status transition table - defines allowed state changes
const ALLOWED_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  PENDING: ["PREPARING", "CANCELLED"],
  PREPARING: ["ON_THE_WAY", "CANCELLED"],
  ON_THE_WAY: ["DELIVERED"],
  DELIVERED: [], // terminal
  CANCELLED: [], // terminal
};

@Injectable()
export class OrdersService {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly repo: OrderRepository,
    @InjectPinoLogger() private readonly logger: PinoLogger,
    private readonly events: EventEmitter2,
    @InjectQueue(QUEUES.notifications) private readonly queue: Queue,
    private readonly notifications: NotificationsService,
    @Inject(DISH_REPOSITORY) private readonly dishRepo: DishRepository,
  ) {}

  findAll(q: FindOrdersQuery, userId?: number, userRoles?: string[]): Page<Order> {
    let rows = this.repo.all();

    // Non-staff callers see orders they placed or that are assigned to them
    if (userId && !userRoles?.includes("staff")) {
      rows = rows.filter((o) => o.customerId === userId || o.courierId === userId);
    }

    // Filter
    if (q.status) rows = rows.filter((o) => o.status === q.status);
    if (q.area) rows = rows.filter((o) => o.area === q.area);

    // Sort (copy first to avoid mutation, handle descending with leading minus)
    const sortField = q.sort.startsWith("-") ? q.sort.slice(1) : q.sort;
    const descending = q.sort.startsWith("-");
    rows = [...rows].sort((a, b) => {
      const comparison = a[sortField].localeCompare(b[sortField]);
      return descending ? -comparison : comparison;
    });

    // Page
    const total = rows.length;
    const items = rows.slice(q.offset, q.offset + q.limit);

    return { items, total, limit: q.limit, offset: q.offset };
  }

  findByRestaurant(restaurantId: number): Page<Order> {
    const rows = this.repo.all().filter((o) => o.restaurantId === restaurantId);
    return { items: rows, total: rows.length, limit: rows.length, offset: 0 };
  }

  findOne(id: number): Order {
    const order = this.repo.byId(id);
    if (!order) {
      throw new OrderNotFoundError(id);
    }
    return order;
  }

  async updateStatus(id: number, status: OrderStatus): Promise<Order> {
    const order = this.findOne(id); // throws 404 if not found

    // Check if transition is allowed
    const allowed = ALLOWED_TRANSITIONS[order.status];
    if (!allowed.includes(status)) {
      throw new InvalidTransitionError(order.status, status);
    }

    const updated = { ...order, status };
    const saved = this.repo.save(updated);
    this.events.emit(ORDER_EVENTS.statusChanged, saved);
    await this.enqueueNotification("order-status-changed", saved, status);
    return saved;
  }

  cancel(id: number): void {
    const order = this.findOne(id); // Validate exists
    this.repo.delete(id);
    this.events.emit(ORDER_EVENTS.cancelled, order);
  }

  feesByArea(): Record<Area, number> {
    return {
      Bole: 4000,
      Kazanchis: 6000,
      Piassa: 6000,
      Megenagna: 6000,
    };
  }

  async create(
    orderData: Omit<Order, "id" | "status" | "totalSantim" | "lines"> & {
      lines: { dishId: number; quantity: number }[];
      totalSantim?: number;
    },
  ): Promise<Order> {
    // The client never prices an order: every line must name a dish on
    // THIS restaurant's menu, and the line captures the price at order
    // time so a later menu change cannot rewrite history. The total is
    // lines + the delivery fee for the area — computed here, not trusted.
    const menu = new Map(
      this.dishRepo
        .all()
        .filter((d) => d.restaurantId === orderData.restaurantId)
        .map((d) => [d.id, d]),
    );
    const lines = orderData.lines.map((l) => {
      const dish = menu.get(l.dishId);
      if (!dish) {
        throw new BadRequestException(
          `Dish ${l.dishId} is not on restaurant ${orderData.restaurantId}'s menu`,
        );
      }
      return {
        dishId: dish.id,
        quantity: l.quantity,
        unitPriceSantim: dish.priceSantim,
      };
    });
    const totalSantim =
      lines.reduce(
        (sum, l) => sum + (l.unitPriceSantim ?? 0) * l.quantity,
        0,
      ) + this.feesByArea()[orderData.area];

    const order: Order = {
      ...orderData,
      id: 0, // Will be assigned by repository
      status: "PENDING",
      lines,
      totalSantim,
    };
    const saved = this.repo.save(order);
    this.logger.info({ orderId: saved.id, area: saved.area }, "Order created");
    this.events.emit(ORDER_EVENTS.placed, saved);
    await this.enqueueNotification("order-confirmed", saved);
    return saved;
  }

  // Day 68 decision, written down: a queue outage must NOT fail order
  // placement — losing a confirmation email is bad, refusing a customer's
  // order because Redis is down is worse. So queue.add is awaited (a
  // Redis write is ~1ms and its failure is now observable) but a failure
  // falls back to Day 65's direct send rather than propagating.
  private async enqueueNotification(
    job: "order-confirmed" | "order-status-changed",
    order: Order,
    status?: OrderStatus,
  ): Promise<void> {
    // BullMQ rejects ":" in custom job ids — "-" separates the parts.
    // JOB_SCOPE keeps ids unique per process (see common/queues.ts).
    const jobId =
      job === "order-confirmed"
        ? `order-confirmed-${JOB_SCOPE}-${order.id}`
        : `order-status-${JOB_SCOPE}-${order.id}-${status}`;
    try {
      await this.queue.add(
        job,
        { orderId: order.id, status },
        { jobId },
      );
    } catch (e) {
      this.logger.error(
        { err: e, jobId },
        "Queue unavailable — sending notification directly",
      );
      if (job === "order-confirmed") {
        await this.notifications.sendOrderConfirmation(order);
      } else {
        await this.notifications.sendOrderStatusChanged(order, status);
      }
    }
  }
}
