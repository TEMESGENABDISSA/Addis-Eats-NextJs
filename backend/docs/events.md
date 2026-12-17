# Socket events — `/orders` namespace

Transport: Socket.IO (`socket.io` client). Connect with the access token in
the handshake auth payload — never in the query string:

```js
const s = io("https://api.addiseats.et/orders", {
  auth: { token: accessToken },
});
```

A connection without a valid token is disconnected immediately. Rooms are
joined server-side: `user:{id}` for every device, `restaurant:{id}` for
restaurant accounts, `order:{id}` only on request via `watchOrder`.

## Client → server

### `watchOrder`

```js
s.emit("watchOrder", { orderId: 4821 }, (ack) => { ... });
```

Body: `{ orderId: number }` (validated — the global HTTP pipe does not apply).
Runs `OrderPolicy.can(user, "read", order)`; a stranger's order gets a
`WsException` ("Not found") and no join — existence is never confirmed.
Ack: `{ event: "watching", data: { orderId } }`.

### `unwatchOrder`

Leaves `order:{id}`. A SPA should emit this on unmount — a navigation does
not clean up rooms; a disconnect does.

## Server → client

All payloads carry `at` (ISO 8601). Send the minimum — clients re-fetch the
order over REST for anything else.

| Event | Room(s) | Payload | Fires when |
|---|---|---|---|
| `order.status` | `order:{id}`, `restaurant:{rid}` | `{ orderId, status, restaurantId, at }` | Any order status transition |
| `order.placed` | `restaurant:{rid}` | `{ orderId, restaurantId, area, totalSantim, at }` | A new order is created (kitchen feed) |
| `order.cancelled` | `order:{id}`, `restaurant:{rid}` | `{ orderId, restaurantId, at }` | An order is cancelled |
| `dish.updated` | `restaurant:{rid}` | `{ dishId, restaurantId, name, priceSantim, at }` | `PATCH /dishes/:id` saves a change — the kitchen's menu feed; never broadcast, never to customers |

## Contract rules

- Name events after facts, not UI actions.
- Add fields only — never rename or remove (no `/v1` to hide behind).
- Reconnect: re-join watched rooms and re-fetch state. Sockets are a hint,
  not the truth — events can be missed while disconnected.
