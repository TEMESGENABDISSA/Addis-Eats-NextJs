import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { SupportController } from "./support.controller";
import { SupportService } from "./support.service";
import {
  InMemorySupportMessageRepository,
  SUPPORT_MESSAGE_REPOSITORY,
} from "./support.repository";

@Module({
  imports: [AiModule],
  controllers: [SupportController],
  providers: [
    SupportService,
    {
      provide: SUPPORT_MESSAGE_REPOSITORY,
      useClass: InMemorySupportMessageRepository,
    },
  ],
})
export class SupportModule {}
