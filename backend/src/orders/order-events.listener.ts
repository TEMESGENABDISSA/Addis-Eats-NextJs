import { Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { ORDER_EVENTS } from "../common/events";
import { QUEUES, JOB_SCOPE } from "../common/queues";
import { NotificationsService } from "../notifications/notifications.service";
import { Order, OrderStatus } from "./order.types";

// The queue side of "one event, two consumers" (Day 73). OrdersService
// emits facts and knows nothing about sockets or queues; this listener
// turns the facts that deserve a durable record into jobs. The gateway
// handles the person watching now — this handles the email that must
// survive a restart.
@Injectable()
export class OrderEventsListener {
  constructor(
    @InjectQueue(QUEUES.notifications) private readonly queue: Queue,
    private readonly notifications: NotificationsService,
    @InjectPinoLogger() private readonly logger: PinoLogger,
  ) {}

  @OnEvent(ORDER_EVENTS.placed)
  onPlaced(order: Order): void {
    void this.enqueue("order-confirmed", order);
  }

  @OnEvent(ORDER_EVENTS.statusChanged)
  onStatusChanged(order: Order): void {
    void this.enqueue("order-status-changed", order, order.status);
  }

  // Day 68 decision, written down: a queue outage must NOT fail order
  // placement — losing a confirmation email is bad, refusing a customer's
  // order because Redis is down is worse. The fallback now lives here
  // because the listener, not the request, owns the notification.
  private async enqueue(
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
      await this.queue.add(job, { orderId: order.id, status }, { jobId });
    } catch (e) {
      this.logger.error(
        { err: e, jobId },
        "Queue unavailable — sending notification directly",
      );
      try {
        if (job === "order-confirmed") {
          await this.notifications.sendOrderConfirmation(order);
        } else {
          await this.notifications.sendOrderStatusChanged(order, status);
        }
      } catch (fallbackErr) {
        // A listener has no request to fail — log and let the process live.
        this.logger.error(
          { err: fallbackErr, jobId },
          "Fallback notification send failed",
        );
      }
    }
  }
}
