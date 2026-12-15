export const MAILER = "MAILER";

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string; // never optional — some clients render only this
  idempotencyKey?: string;
}

export interface MailerService {
  send(input: SendMailInput): Promise<void>;
}

// Day 60's redaction, applied at the source: enough to debug with,
// not a customer's address sitting in a shipped log file.
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 3)}***@${domain}`;
}
