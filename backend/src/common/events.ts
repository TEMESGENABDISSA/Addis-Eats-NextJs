// Internal application-event names. Listeners (gateway, notifications)
// subscribe with @OnEvent; the emitting service knows nothing about them.
// The Order entity travels the bus; each listener shapes its own wire
// payload — the socket contract lives in orders.gateway.ts.
export const ORDER_EVENTS = {
  placed: "order.placed",
  statusChanged: "order.status.changed",
  cancelled: "order.cancelled",
} as const;
