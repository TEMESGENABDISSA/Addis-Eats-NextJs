import { Processor, WorkerHost, OnWorkerEvent } from "@nestjs/bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Job } from "bullmq";
import { OrdersService } from "../orders/orders.service";
import { NotificationsService } from "../notifications/notifications.service";
import { OrderNotFoundError } from "../orders/order.errors";
import { OrderStatus } from "../orders/order.types";
import { QUEUES } from "../common/queues";

// Consumes the notifications queue. Jobs carry ids, not payloads — the
// order is re-read at run time so a job that fires minutes late sees
// current data, not a stale snapshot.
@Processor(QUEUES.notifications)
export class NotificationsProcessor extends WorkerHost {
  constructor(
    private readonly orders: OrdersService,
    private readonly notifications: NotificationsService,
    @InjectPinoLogger() private readonly logger: PinoLogger,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case "order-confirmed":
        return this.confirm(job);
      case "order-status-changed":
        return this.statusChanged(job);
      default:
        throw new Error(`unknown job ${job.name}`);
    }
  }

  private async confirm(job: Job): Promise<void> {
    const order = this.orderFor(job);
    if (!order) return;
    await this.notifications.sendOrderConfirmation(order);
  }

  private async statusChanged(job: Job): Promise<void> {
    const order = this.orderFor(job);
    if (!order) return;
    await this.notifications.sendOrderStatusChanged(
      order,
      job.data.status as OrderStatus | undefined,
    );
  }

  // An order deleted between enqueue and run (cancel deletes the row)
  // means there is nothing to mail about — complete, don't retry.
  private orderFor(job: Job) {
    try {
      return this.orders.findOne(job.data.orderId as number);
    } catch (e) {
      if (e instanceof OrderNotFoundError) {
        this.logger.warn(
          { jobId: job.id, orderId: job.data.orderId },
          "Notification job for missing order — skipped",
        );
        return null;
      }
      throw e;
    }
  }

  // A queue you cannot see is a place work goes to die — every job gets
  // a log line with its id, duration and attempt count.
  @OnWorkerEvent("completed")
  onDone(job: Job): void {
    this.logger.info(
      {
        job: job.name,
        id: job.id,
        ms: Date.now() - (job.processedOn ?? Date.now()),
        attempts: job.attemptsMade,
      },
      "Job completed",
    );
  }

  @OnWorkerEvent("failed")
  onFail(job: Job, err: Error): void {
    this.logger.error(
      { job: job.name, id: job.id, attempts: job.attemptsMade, err: err.message },
      "Job failed",
    );
  }
}
