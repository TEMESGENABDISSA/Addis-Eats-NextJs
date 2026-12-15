import { Injectable } from "@nestjs/common";
import { SupportMessage } from "./support.types";

export const SUPPORT_MESSAGE_REPOSITORY = "SUPPORT_MESSAGE_REPOSITORY";

export interface SupportMessageRepository {
  all(): SupportMessage[];
  byId(id: number): SupportMessage | undefined;
  save(m: SupportMessage): SupportMessage;
}

@Injectable()
export class InMemorySupportMessageRepository
  implements SupportMessageRepository
{
  private readonly rows = new Map<number, SupportMessage>();
  private nextId = 1;

  all(): SupportMessage[] {
    return [...this.rows.values()];
  }

  byId(id: number): SupportMessage | undefined {
    return this.rows.get(id);
  }

  save(m: SupportMessage): SupportMessage {
    const saved = { ...m, id: m.id || this.nextId++ };
    this.rows.set(saved.id, saved);
    return saved;
  }
}
