import { randomUUID } from "node:crypto";

// Queue names shared by producers (services) and consumers (processors).
// One queue per kind of work: different retry policies and failure
// inspection per domain, same Redis.
export const QUEUES = {
  notifications: "notifications",
  ai: "ai",
  maintenance: "maintenance",
} as const;

// Entity ids come from in-memory repositories that restart at 1 on every
// boot, so `triage-1` or `order-confirmed-15` from a previous process
// would collide with a retained completed job and silently dedup the new
// work away. Scoping entity jobIds to this process keeps dedup correct
// within a lifetime — which is the only lifetime the ids have. Against a
// durable database ids never repeat and the scope is harmless. The
// date-based sweep jobId deliberately does NOT use this: cross-instance
// dedup of `sweep-YYYY-MM-DD` is the point.
export const JOB_SCOPE = randomUUID();
