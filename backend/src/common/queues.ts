// Queue names shared by producers (services) and consumers (processors).
// One queue per kind of work: different retry policies and failure
// inspection per domain, same Redis.
export const QUEUES = {
  notifications: "notifications",
  ai: "ai",
  maintenance: "maintenance",
} as const;
