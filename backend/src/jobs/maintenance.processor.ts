import { Processor, WorkerHost, OnWorkerEvent } from "@nestjs/bullmq";
import { Inject, Injectable } from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Job } from "bullmq";
import { QUEUES } from "../common/queues";
import { STORAGE, StorageService } from "../storage/storage.interface";
import {
  RestaurantRepository,
  RESTAURANT_REPOSITORY,
} from "../restaurants/restaurants.repository";
import {
  DishRepository,
  DISH_REPOSITORY,
} from "../dishes/dishes.repository";

// The sweep itself: list every stored key, keep the ones the database
// references, delete the rest. A large count is not normal — it means
// Day 64's setImage ordering has a bug worth finding.
@Injectable()
@Processor(QUEUES.maintenance)
export class MaintenanceProcessor extends WorkerHost {
  constructor(
    @Inject(STORAGE) private readonly storage: StorageService,
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurants: RestaurantRepository,
    @Inject(DISH_REPOSITORY) private readonly dishes: DishRepository,
    @InjectPinoLogger() private readonly logger: PinoLogger,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case "sweep-orphans":
        return this.sweepOrphans();
      default:
        throw new Error(`unknown job ${job.name}`);
    }
  }

  private async sweepOrphans(): Promise<void> {
    const referenced = new Set<string>();
    for (const r of this.restaurants.all()) {
      if (r.imageKey) referenced.add(r.imageKey);
      if (r.imageThumbKey) referenced.add(r.imageThumbKey);
    }
    for (const d of this.dishes.all()) {
      if (d.imageKey) referenced.add(d.imageKey);
      if (d.imageThumbKey) referenced.add(d.imageThumbKey);
    }

    const stored = await this.storage.list();
    let deleted = 0;
    for (const key of stored) {
      if (!referenced.has(key)) {
        await this.storage.delete(key);
        deleted++;
      }
    }
    this.logger.info(
      { stored: stored.length, referenced: referenced.size, deleted },
      "Orphan sweep complete",
    );
  }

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
