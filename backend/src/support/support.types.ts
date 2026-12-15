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

// No events: triage is a queue job since Day 68 — nothing emits
// in-process events from this module.
