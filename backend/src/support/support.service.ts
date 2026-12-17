import { Injectable, Inject } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { AI, AiService } from "../ai/ai.interface";
import { loadPrompt } from "../ai/prompts";
import { QUEUES, JOB_SCOPE } from "../common/queues";
import {
  SupportMessage,
  SupportCategory,
  Urgency,
} from "./support.types";
import {
  SupportMessageRepository,
  SUPPORT_MESSAGE_REPOSITORY,
} from "./support.repository";
import { CreateSupportMessageDto } from "./dto/create-support-message.dto";
import { Page } from "../common/page";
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
    @InjectQueue(QUEUES.ai) private readonly queue: Queue,
    @InjectPinoLogger() private readonly logger: PinoLogger,
  ) {}

  // 201 immediately — the model call is two seconds of somebody else's
  // computer and must never sit on the request path. Day 68: the enqueue
  // is a ~1ms Redis write we await; if Redis is down we fall back to the
  // old fire-and-forget classify rather than lose the message's triage.
  async create(dto: CreateSupportMessageDto): Promise<SupportMessage> {
    const saved = this.repo.save({
      id: 0,
      text: dto.text,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
    try {
      await this.queue.add(
        "triage-support-message",
        { messageId: saved.id },
        // BullMQ rejects ":" in job ids; JOB_SCOPE survives restarts.
        { jobId: `triage-${JOB_SCOPE}-${saved.id}` },
      );
    } catch (e) {
      this.logger.error(
        { err: e, messageId: saved.id },
        "Queue unavailable — triaging inline",
      );
      void this.classify(saved);
    }
    return saved;
  }

  all(): Page<SupportMessage> {
    const items = this.repo.all();
    return { items, total: items.length, limit: items.length, offset: 0 };
  }

  // Entry point for the ai-queue worker: jobs carry an id, never the
  // message — the record may have changed since the job was enqueued.
  async classifyById(id: number): Promise<void> {
    const message = this.repo.byId(id);
    if (!message) {
      this.logger.warn({ messageId: id }, "Triage job for missing message");
      return;
    }
    await this.classify(message);
  }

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
