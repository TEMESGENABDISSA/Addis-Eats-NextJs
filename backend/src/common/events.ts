// Internal application-event names. Listeners (gateway, notifications)
// subscribe with @OnEvent; the emitting service knows nothing about them.
// The Order entity travels the bus; each listener shapes its own wire
// payload — the socket contract lives in orders.gateway.ts.
export const ORDER_EVENTS = {
  placed: "order.placed",
  statusChanged: "order.status.changed",
  cancelled: "order.cancelled",
} as const;

// Dish facts worth telling the kitchen about. Only "updated" exists —
// a dish is created rarely and its image is nobody's live feed (Day 73
// table: price/unavailable changes push to the restaurant room only).
export const DISH_EVENTS = {
  updated: "dish.updated",
} as const;
