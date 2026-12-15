import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { AiModule } from "../ai/ai.module";
import { QUEUES } from "../common/queues";
import { SupportController } from "./support.controller";
import { SupportService } from "./support.service";
import {
  InMemorySupportMessageRepository,
  SUPPORT_MESSAGE_REPOSITORY,
} from "./support.repository";

@Module({
  imports: [AiModule, BullModule.registerQueue({ name: QUEUES.ai })],
  controllers: [SupportController],
  providers: [
    SupportService,
    {
      provide: SUPPORT_MESSAGE_REPOSITORY,
      useClass: InMemorySupportMessageRepository,
    },
  ],
  // Exported for the ai-queue worker in JobsModule.
  exports: [SupportService],
})
export class SupportModule {}
