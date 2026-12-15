// Day 66 smoke test — two accounts, room isolation, no-token refusal.
import { io } from "socket.io-client";

const API = "http://localhost:3001/api/v1";
const WS = "http://localhost:3001/orders";

const login = async (email) => {
  const r = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  return (await r.json()).accessToken;
};

const [customerTok, customer2Tok, staffTok] = await Promise.all([
  login("customer@addiseats.et"),
  login("customer2@addiseats.et"),
  login("staff@addiseats.et"),
]);

const events = { A: [], B: [] };
const connect = (token, tag) =>
  new Promise((resolve, reject) => {
    const s = io(WS, token ? { auth: { token } } : {});
    const to = setTimeout(() => reject(new Error(`${tag} connect timeout`)), 5000);
    s.on("connect", () => {
      clearTimeout(to);
      resolve(s);
    });
    s.on("connect_error", reject);
    for (const ev of ["order.status", "order.placed", "order.cancelled"]) {
      s.on(ev, (d) => events[tag].push(`${ev} ${JSON.stringify(d)}`));
    }
    s.on("exception", (e) => events[tag].push(`exception ${JSON.stringify(e)}`));
  });

const emitAck = (s, event, body) =>
  new Promise((res) => {
    // A WsException arrives as an "exception" event, not an ack — race them.
    const onEx = (e) => res({ exception: e });
    s.once("exception", onEx);
    const timer = setTimeout(() => {
      s.off("exception", onEx);
      res({ timeout: true });
    }, 3000);
    s.emit(event, body, (ack) => {
      clearTimeout(timer);
      s.off("exception", onEx);
      res(ack);
    });
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 1. No token -> disconnected
{
  const s = io(WS, {});
  const reason = await new Promise((res) => {
    s.on("disconnect", res);
    setTimeout(() => res("TIMEOUT"), 4000);
  });
  console.log("no-token disconnect reason:", reason);
  s.close();
}

// 2. Two customers
const A = await connect(customerTok, "A"); // customer (owns order 1)
const B = await connect(customer2Tok, "B"); // customer2 (owns order 4)

console.log("A watch own order 1:", JSON.stringify(await emitAck(A, "watchOrder", { orderId: 1 })));
console.log("A watch stranger order 4:", JSON.stringify(await emitAck(A, "watchOrder", { orderId: 4 })));
console.log("B watch own order 4:", JSON.stringify(await emitAck(B, "watchOrder", { orderId: 4 })));
console.log("B watch stranger order 1:", JSON.stringify(await emitAck(B, "watchOrder", { orderId: 1 })));

// 3. Staff moves order 1 PENDING -> PREPARING
const r = await fetch(`${API}/orders/1/status`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${staffTok}` },
  body: JSON.stringify({ status: "PREPARING" }),
});
console.log("PATCH status:", r.status);
await sleep(1000);

console.log("A events:", events.A);
console.log("B events:", events.B);

const pass =
  events.A.some((e) => e.includes('"orderId":1')) &&
  !events.B.some((e) => e.includes('"orderId":1'));
console.log(pass ? "PASS: event reached only the right room" : "FAIL");

A.close(); B.close();
process.exit(pass ? 0 : 1);
