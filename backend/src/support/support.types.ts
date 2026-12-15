export const SUPPORT_CATEGORIES = [
  "DELIVERY_FAILURE",
  "FOOD_QUALITY",
  "PAYMENT",
  "ACCOUNT",
  "OTHER",
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export type Urgency = "LOW" | "HIGH";

export type TriageStatus = "pending" | "done" | "fallback";

export interface SupportMessage {
  readonly id: number;
  text: string;
  category?: SupportCategory;
  urgency?: Urgency;
  status: TriageStatus;
  createdAt: string;
}

export const SUPPORT_EVENTS = {
  messageCreated: "support.message.created",
} as const;
