import { Injectable } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Cron } from "@nestjs/schedule";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Queue } from "bullmq";
import { QUEUES } from "../common/queues";

// Day 64's promise, kept: replaced images leave orphaned files, and the
// plan was always a sweep. The cron only ENQUEUES — a scheduled method
// that does the work itself is a blocked event loop on a timer, and it
// would bypass retries, logging and the failed set.
//
// Time zone is explicit: containers run UTC, and "three in the morning"
// in Addis Ababa is not 03:00 UTC.
//
// Multi-instance note: @Cron fires on every instance. The date-based
// jobId deduplicates the adds — `sweep:2026-12-15` can only exist once,
// so three clocks produce one job. That is deduplication, not a
// distributed lock; a dedicated scheduler process is Module 7's answer.
@Injectable()
export class MaintenanceService {
  constructor(
    @InjectQueue(QUEUES.maintenance) private readonly queue: Queue,
    @InjectPinoLogger() private readonly logger: PinoLogger,
  ) {}

  @Cron("0 3 * * 0", {
    name: "sweep-orphans",
    timeZone: "Africa/Addis_Ababa",
  })
  async scheduleSweep(): Promise<void> {
    const day = new Date().toISOString().slice(0, 10);
    // BullMQ rejects ":" in custom job ids — "-" separates the parts.
    const jobId = `sweep-${day}`;
    await this.queue.add("sweep-orphans", {}, { jobId });
    this.logger.info({ jobId }, "Orphan sweep enqueued");
  }
}
