import { Module } from "@nestjs/common";
import { AI } from "./ai.interface";
import { FakeAiService } from "./fake-ai.service";
import { OpenAiService } from "./openai-ai.service";
import { env } from "../config/env";

@Module({
  providers: [
    // Only the chosen implementation is instantiated — listing both as
    // plain providers would boot the real one (and demand its key) always.
    // Fifth time, same shape: interface, fake for development and CI,
    // real provider behind a token, one line deciding which is in use.
    // AI_PROVIDER=openai with no OPENAI_API_KEY fails at boot — by design.
    {
      provide: AI,
      useClass:
        env.AI_PROVIDER === "openai" ? OpenAiService : FakeAiService,
    },
  ],
  exports: [AI],
})
export class AiModule {}
