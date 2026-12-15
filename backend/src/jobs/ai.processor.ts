import { Processor, WorkerHost, OnWorkerEvent } from "@nestjs/bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { Job } from "bullmq";
import { SupportService } from "../support/support.service";
import { QUEUES } from "../common/queues";

@Processor(QUEUES.ai)
export class AiProcessor extends WorkerHost {
  constructor(
    private readonly support: SupportService,
    @InjectPinoLogger() private readonly logger: PinoLogger,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case "triage-support-message":
        return this.support.classifyById(job.data.messageId as number);
      default:
        throw new Error(`unknown job ${job.name}`);
    }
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
