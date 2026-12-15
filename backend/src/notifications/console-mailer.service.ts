import { Injectable } from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { MailerService, SendMailInput, maskEmail } from "./mailer.interface";

// The whole development workflow for templates: place an order, open the
// rendered file in a browser. No provider, no inbox, no waiting.
@Injectable()
export class ConsoleMailerService implements MailerService {
  private readonly dir = join(process.cwd(), "tmp", "mail");

  constructor(@InjectPinoLogger() private readonly logger: PinoLogger) {}

  async send(input: SendMailInput): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    const base = `${Date.now()}-${randomUUID().slice(0, 8)}`;
    await Promise.all([
      writeFile(join(this.dir, `${base}.html`), input.html, "utf8"),
      writeFile(join(this.dir, `${base}.txt`), input.text, "utf8"),
    ]);
    this.logger.info(
      { to: maskEmail(input.to), subject: input.subject },
      "Mail captured (console mailer)",
    );
  }
}
