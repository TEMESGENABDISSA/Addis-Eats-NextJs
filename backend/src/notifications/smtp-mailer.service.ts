import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createTransport, Transporter } from "nodemailer";
import { MailerService, SendMailInput } from "./mailer.interface";

// Only ever instantiated in production — the module picks the console
// mailer everywhere else, so these credentials are never required in dev.
@Injectable()
export class SmtpMailerService implements MailerService, OnModuleDestroy {
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    this.transport = createTransport({
      host: this.config.getOrThrow("SMTP_HOST"),
      port: Number(this.config.getOrThrow("SMTP_PORT")),
      secure: true,
      auth: {
        user: this.config.getOrThrow("SMTP_USER"),
        pass: this.config.getOrThrow("SMTP_PASS"),
      },
    });
    this.from = this.config.getOrThrow("MAIL_FROM");
  }

  async send(input: SendMailInput): Promise<void> {
    await this.transport.sendMail({
      from: this.from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
  }

  async onModuleDestroy(): Promise<void> {
    this.transport.close();
  }
}
