import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AiService, CompletionInput, CompletionResult } from "./ai.interface";

const ENDPOINT = "https://api.openai.com/v1/chat/completions";
const TIMEOUT_MS = 10_000;
const MAX_RETRIES = 2; // only on 429 and 5xx — a 400 is wrong every time

// Only instantiated when AI_PROVIDER=openai — the module defaults to the
// fake, so a missing key fails at boot rather than at the first customer.
@Injectable()
export class OpenAiService implements AiService {
  private readonly logger = new Logger("OpenAiService");
  private readonly apiKey: string;
  private readonly model: string;

  constructor(config: ConfigService) {
    // getOrThrow passes on an empty string — check truthiness too, so a
    // blank key fails at boot rather than on the first customer request.
    this.apiKey = config.getOrThrow("OPENAI_API_KEY");
    if (!this.apiKey) throw new Error("OPENAI_API_KEY is empty");
    this.model = config.get("OPENAI_MODEL") ?? "gpt-4o-mini";
  }

  async complete(input: CompletionInput): Promise<CompletionResult> {
    const started = Date.now();
    const body = {
      model: this.model,
      messages: [
        { role: "system", content: input.system },
        { role: "user", content: input.user },
      ],
      temperature: input.temperature ?? 0,
      max_tokens: input.maxTokens,
    };

    const res = await this.withRetries(() =>
      fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }),
    );

    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    // Log cost, never content — Day 60's rule applies to completions too.
    this.logger.log({
      ms: Date.now() - started,
      inTok: json.usage?.prompt_tokens ?? null,
      outTok: json.usage?.completion_tokens ?? null,
    });

    return {
      text: json.choices?.[0]?.message?.content ?? "",
      promptTokens: json.usage?.prompt_tokens ?? 0,
      completionTokens: json.usage?.completion_tokens ?? 0,
    };
  }

  private async withRetries(
    call: () => Promise<Response>,
  ): Promise<Response> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await call();
        if (res.ok || (res.status < 500 && res.status !== 429)) return res;
        lastError = new Error(`provider ${res.status}`);
      } catch (e) {
        lastError = e; // timeout / network — worth one more try
      }
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
      }
    }
    throw lastError;
  }
}
