#!/usr/bin/env node
// Authorisation matrix — Day 73. Every interesting route × every caller,
// expectations written from the design (not copied from the code), then
// run against a live API. A cell that disagrees is either a bug or an
// out-of-date document; both need an answer today.
//
//   node scripts/authz-matrix.mjs [baseUrl]
//
// Defaults to http://localhost:3001/api/v1. Password: TEST_PASSWORD or
// the documented seed password. Requires `npm run seed`-equivalent data
// (the API self-seeds on boot). Run BEFORE test:api if you can — the
// script spends four login attempts against the 5/15min throttle.

const API = process.argv[2] ?? "http://localhost:3001/api/v1";
const PASSWORD = process.env.TEST_PASSWORD ?? "password123";

const ACCOUNTS = {
  customer: "customer@addiseats.et",
  customer2: "customer2@addiseats.et",
  courier: "courier@addiseats.et",
  restaurant: "restaurant@addiseats.et", // owns restaurantId 1
  staff: "staff@addiseats.et",
};

const tokens = {};
let fails = 0;
let checks = 0;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.status;
}

async function login(email) {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!res.ok) throw new Error(`login ${email} -> ${res.status}`);
  return (await res.json()).accessToken;
}

async function check(label, method, path, token, body, expected) {
  checks++;
  const got = await call(method, path, { token, body });
  const ok = got === expected;
  if (!ok) fails++;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${method.padEnd(6)} ${path.padEnd(42)} ` +
      `as ${label.padEnd(10)} -> ${got} (expected ${expected})`,
  );
  return got;
}

const orderBody = (restaurantId, dishId) => ({
  customerName: "Matrix Runner",
  area: "Bole",
  restaurantId,
  lines: [{ dishId, quantity: 1 }],
});

async function main() {
  for (const [role, email] of Object.entries(ACCOUNTS)) {
    tokens[role] = await login(email);
  }
  console.log(`tokens acquired for ${Object.keys(tokens).length} roles\n`);

  // ---- fixtures, discovered not hard-coded -------------------------
  const dishOf = async (rid) => {
    const res = await fetch(
      `${API}/dishes?restaurantId=${rid}`,
      { headers: { Authorization: `Bearer ${tokens.customer}` } },
    );
    const page = await res.json();
    return page.items[0].id;
  };
  const dishOwn = await dishOf(1); // restaurant@'s menu
  const dishOther = await dishOf(2); // Kategna's menu

  // Three fresh PENDING orders on restaurant 1's menu — one per role
  // cell that mutates, so the script is re-runnable within a process.
  const mkOrder = async (who) => {
    const res = await fetch(`${API}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokens[who]}`,
      },
      body: JSON.stringify(orderBody(1, dishOwn)),
    });
    if (!res.ok) throw new Error(`fixture order as ${who} -> ${res.status}`);
    return (await res.json()).id;
  };
  const orderA = await mkOrder("customer"); // restaurant + staff status cells
  const orderB = await mkOrder("customer"); // customer DELETE cell
  const orderC = await mkOrder("staff"); // staff POST cell + DELETE cell

  // Seed fixtures that must not mutate: order 1 = customer's PENDING,
  // order 3 = courier's ON_THE_WAY, order 4 = customer2's DELIVERED.

  // ---- public rows: every caller including none --------------------
  for (const [label, token] of [
    ["none", undefined],
    ["customer", tokens.customer],
    ["courier", tokens.courier],
    ["restaurant", tokens.restaurant],
    ["staff", tokens.staff],
  ]) {
    await check(label, "GET", "/restaurants", token, null, 200);
    await check(label, "GET", "/restaurants/1/dishes", token, null, 200);
  }

  // ---- customer -----------------------------------------------------
  await check("customer", "GET", "/orders/1", tokens.customer, null, 200);
  await check("customer", "GET", "/orders/4", tokens.customer, null, 404); // customer2's
  // Order 3 is customer@'s own order (customerId 2) that courier@ (id 3)
  // is carrying — ownership and assignment are different questions, and
  // both parties may read it.
  await check("customer", "GET", "/orders/3", tokens.customer, null, 200);
  await check("customer", "PATCH", `/orders/${orderA}/status`, tokens.customer,
    { status: "PREPARING" }, 403);
  await check("customer", "POST", "/dishes", tokens.customer,
    { name: "Injected", priceSantim: 100, restaurantId: 1 }, 403);
  await check("customer", "POST", "/restaurants", tokens.customer,
    { name: "Fake Kitchen", area: "Bole" }, 403);
  await check("customer", "GET", "/restaurants/1/orders", tokens.customer, null, 403);
  await check("customer", "PATCH", `/dishes/${dishOwn}`, tokens.customer,
    { priceSantim: 1 }, 403);
  await check("customer", "POST", "/orders", tokens.customer,
    orderBody(1, dishOwn), 201);
  await check("customer", "DELETE", `/orders/${orderB}`, tokens.customer, null, 204);
  await check("customer", "POST", "/auth/logout", tokens.customer, null, 204);
  // customer token is now dead — every later customer cell would 401,
  // which is itself the logout contract; nothing customer-scoped follows.

  // ---- courier ------------------------------------------------------
  await check("courier", "POST", "/orders", tokens.courier, orderBody(1, dishOwn), 403);
  await check("courier", "POST", "/dishes", tokens.courier,
    { name: "Courier Dish", priceSantim: 100, restaurantId: 1 }, 403);
  await check("courier", "POST", "/restaurants", tokens.courier,
    { name: "Courier Kitchen", area: "Bole" }, 403);
  await check("courier", "GET", "/restaurants/1/orders", tokens.courier, null, 403);
  await check("courier", "PATCH", `/dishes/${dishOwn}`, tokens.courier,
    { priceSantim: 1 }, 403);
  await check("courier", "GET", "/orders/3", tokens.courier, null, 200); // assigned
  await check("courier", "GET", "/orders/1", tokens.courier, null, 404); // not assigned
  // Authorized but illegal: ON_THE_WAY -> CANCELLED is not a transition.
  // 409 proves the policy passed and the table refused — the two layers
  // answering different questions.
  await check("courier", "PATCH", "/orders/3/status", tokens.courier,
    { status: "CANCELLED" }, 409);
  await check("courier", "PATCH", "/orders/1/status", tokens.courier,
    { status: "PREPARING" }, 404); // not their order at all
  await check("courier", "DELETE", "/orders/3", tokens.courier, null, 404);
  await check("courier", "POST", "/auth/logout", tokens.courier, null, 204);

  // ---- restaurant (@ owns restaurantId 1) ----------------------------
  await check("restaurant", "PATCH", `/dishes/${dishOwn}`, tokens.restaurant,
    { priceSantim: 12345 }, 200);
  await check("restaurant", "PATCH", `/dishes/${dishOther}`, tokens.restaurant,
    { priceSantim: 1 }, 403);
  await check("restaurant", "POST", "/dishes", tokens.restaurant,
    { name: "Matrix Dish", priceSantim: 100, restaurantId: 1 }, 201);
  await check("restaurant", "POST", "/dishes", tokens.restaurant,
    { name: "Poached Dish", priceSantim: 100, restaurantId: 2 }, 403);
  await check("restaurant", "POST", "/orders", tokens.restaurant, orderBody(1, dishOwn), 403);
  await check("restaurant", "POST", "/restaurants", tokens.restaurant,
    { name: "Spawned Kitchen", area: "Bole" }, 403);
  await check("restaurant", "GET", `/orders/${orderA}`, tokens.restaurant, null, 404);
  await check("restaurant", "GET", "/restaurants/1/orders", tokens.restaurant, null, 200);
  await check("restaurant", "GET", "/restaurants/2/orders", tokens.restaurant, null, 403);
  await check("restaurant", "PATCH", `/orders/${orderA}/status`, tokens.restaurant,
    { status: "PREPARING" }, 200);
  await check("restaurant", "DELETE", `/orders/${orderA}`, tokens.restaurant, null, 404);
  await check("restaurant", "POST", "/auth/logout", tokens.restaurant, null, 204);

  // ---- staff ---------------------------------------------------------
  await check("staff", "GET", "/orders/1", tokens.staff, null, 200);
  await check("staff", "PATCH", `/dishes/${dishOther}`, tokens.staff,
    { priceSantim: 23456 }, 200);
  await check("staff", "POST", "/dishes", tokens.staff,
    { name: "Staff Dish", priceSantim: 100, restaurantId: 2 }, 201);
  await check("staff", "POST", "/restaurants", tokens.staff,
    { name: "Staff Kitchen", area: "Kazanchis" }, 201);
  // orderC was created by staff above via mkOrder — POST /orders as
  // staff is itself a cell; assert it again explicitly for the record.
  await check("staff", "POST", "/orders", tokens.staff, orderBody(1, dishOwn), 201);
  await check("staff", "GET", "/restaurants/2/orders", tokens.staff, null, 200);
  // orderA is PREPARING now (restaurant accepted) — staff may advance it.
  await check("staff", "PATCH", `/orders/${orderA}/status`, tokens.staff,
    { status: "ON_THE_WAY" }, 200);
  await check("staff", "DELETE", `/orders/${orderC}`, tokens.staff, null, 204);
  await check("staff", "POST", "/auth/logout", tokens.staff, null, 204);

  // ---- unauthenticated ------------------------------------------------
  await check("none", "GET", "/orders/1", undefined, null, 401);
  await check("none", "POST", "/orders", undefined, orderBody(1, dishOwn), 401);
  await check("none", "PATCH", `/dishes/${dishOwn}`, undefined, { priceSantim: 1 }, 401);
  await check("none", "POST", "/auth/logout", undefined, null, 401);

  console.log(`\n${checks} cells, ${fails} FAIL`);
  process.exit(fails ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
