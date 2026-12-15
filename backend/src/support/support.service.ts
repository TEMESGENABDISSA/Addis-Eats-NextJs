import { Injectable, Inject } from "@nestjs/common";
import { EventEmitter2, OnEvent } from "@nestjs/event-emitter";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { AI, AiService } from "../ai/ai.interface";
import { loadPrompt } from "../ai/prompts";
import {
  SupportMessage,
  SupportCategory,
  Urgency,
  SUPPORT_EVENTS,
} from "./support.types";
import {
  SupportMessageRepository,
  SUPPORT_MESSAGE_REPOSITORY,
} from "./support.repository";
import { CreateSupportMessageDto } from "./dto/create-support-message.dto";
import { TriageResultDto } from "./triage-result.dto";

// Both failure paths — not-JSON and invented-category — land here. A
// human triages it, which is what would have happened without the feature.
const FALLBACK: { category: SupportCategory; urgency: Urgency } = {
  category: "OTHER",
  urgency: "LOW",
};

// Data minimisation, in one place: a classifier needs the complaint and
// nothing else. Names aren't in the DTO at all; phones and emails inside
// the free text are stripped before anything leaves the building.
function stripPii(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/(\+251|0)?[79]\d{8}\b/g, "[phone]");
}

@Injectable()
export class SupportService {
  constructor(
    @Inject(SUPPORT_MESSAGE_REPOSITORY)
    private readonly repo: SupportMessageRepository,
    @Inject(AI) private readonly ai: AiService,
    private readonly events: EventEmitter2,
    @InjectPinoLogger() private readonly logger: PinoLogger,
  ) {}

  // 201 immediately — the model call is two seconds of somebody else's
  // computer and must never sit on the request path.
  create(dto: CreateSupportMessageDto): SupportMessage {
    const saved = this.repo.save({
      id: 0,
      text: dto.text,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
    this.events.emit(SUPPORT_EVENTS.messageCreated, saved);
    return saved;
  }

  all(): SupportMessage[] {
    return this.repo.all();
  }

  @OnEvent(SUPPORT_EVENTS.messageCreated)
  async classify(message: SupportMessage): Promise<void> {
    const started = Date.now();
    try {
      const res = await this.ai.complete({
        system: loadPrompt("triage.system.md"),
        user: stripPii(message.text),
        maxTokens: 40,
        temperature: 0,
      });

      // Cost is observable on every call — latency and both token counts.
      this.logger.info(
        {
          messageId: message.id,
          ms: Date.now() - started,
          inTok: res.promptTokens,
          outTok: res.completionTokens,
        },
        "Triage completion",
      );

      const result = await this.validate(res.text);
      this.repo.save({
        ...message,
        category: result.category,
        urgency: result.urgency,
        status: result === FALLBACK ? "fallback" : "done",
      });
    } catch (e) {
      this.logger.error(
        { err: e, messageId: message.id },
        "Triage failed — stored as fallback",
      );
      this.repo.save({ ...message, ...FALLBACK, status: "fallback" });
    }
  }

  // JSON.parse failure and schema failure are different problems with the
  // same answer: OTHER/LOW, and a human reads the queue.
  private async validate(text: string): Promise<{
    category: SupportCategory;
    urgency: Urgency;
  }> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return FALLBACK;
    }
    const dto = plainToInstance(TriageResultDto, parsed);
    const errors = await validate(dto);
    if (errors.length > 0) return FALLBACK;
    return { category: dto.category, urgency: dto.urgency };
  }
}
