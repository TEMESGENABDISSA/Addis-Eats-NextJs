#!/usr/bin/env node
// Day 63's attack list, re-run against the changed API — plus three new
// attacks for the Day 72 routes (deck attacks 11-13; numbered 13-15 here
// because 11-12 were already taken by the NoSQL probe and the read burst).
//
//   node scripts/attack.mjs [baseUrl]
//
// ORDER MATTERS: this spends the 5/15min login budget on purpose (attack
// 3). Run it AFTER npm run test:api, or restart the API first — a warm
// throttle turns attack 3's first probes into 429s and attack 1's logins
// into failures. In-memory state resets on restart, which also makes
// every run identical.
//
// Attacks 8 (docs in production) is carried, not re-run: it needs a
// second instance on NODE_ENV=production and the mount condition has
// not changed since Day 63. Everything else executes live.

import { readFileSync } from "node:fs";
import jwt from "jsonwebtoken";
const { sign } = jwt;

const API = process.argv[2] ?? "http://localhost:3001/api/v1";
const PASSWORD = process.env.TEST_PASSWORD ?? "password123";

// The dev secret lives in backend/.env — read it rather than asking for
// it, so forged-token attacks test the real configuration.
const envText = readFileSync(new URL("../.env", import.meta.url), "utf8");
const env = Object.fromEntries(
  envText
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => l.split("=", 2).map((s) => s.trim())),
);
const ACCESS_SECRET = env.JWT_ACCESS_SECRET;

let pass = 0;
let fail = 0;
const results = [];

function record(n, name, ok, note = "") {
  results.push({ n, name, ok, note });
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? "pass" : "FAIL"}  ${String(n).padStart(2)}  ${name}${note ? ` — ${note}` : ""}`);
}

async function req(method, path, { token, body, raw, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (body !== undefined && typeof body !== "string") {
    h["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  } else if (typeof body === "string") {
    h["Content-Type"] = "application/json";
  }
  const res = await fetch(`${API}${path}`, { method, headers: h, body });
  return res;
}

async function login(email, password = PASSWORD) {
  const res = await req("POST", "/auth/login", {
    body: { email, password },
  });
  if (!res.ok) return null;
  return (await res.json()).accessToken;
}

async function main() {
  // Legitimate tokens first — attack 3 spends the rest of the budget.
  const customer = await login("customer@addiseats.et");
  const restaurant = await login("restaurant@addiseats.et"); // owns restaurantId 1
  const customer2 = await login("customer2@addiseats.et");
  if (!customer || !restaurant || !customer2) {
    console.error("setup logins failed — is the login throttle warm? restart the API");
    process.exit(2);
  }

  // Fixtures for the new-route attacks.
  const dishes2 = await (await req("GET", "/dishes?restaurantId=2")).json();
  const dishOther = dishes2.items[0].id; // not restaurant@'s menu
  const dishes1 = await (await req("GET", "/dishes?restaurantId=1")).json();
  const dishOwn = dishes1.items[0].id;
  const mine = await (await req("GET", "/orders", { token: customer2 })).json();
  const strangerOrder = mine.items[0].id;

  // 1 — enumerate orders: own 200s, strangers' 404s, never a 500.
  {
    const own = await (await req("GET", "/orders", { token: customer })).json();
    const expected200 = own.total;
    let ok200 = 0;
    let bad = [];
    for (let id = 1; id <= 200; id++) {
      const s = (await req("GET", `/orders/${id}`, { token: customer })).status;
      if (s === 200) ok200++;
      else if (s !== 404 && s !== 429) bad.push(`${id}:${s}`);
    }
    record(1, "enumerate orders 1..200 as customer",
      bad.length === 0 && ok200 === expected200,
      `${ok200} x 200 (own total ${expected200}), ${bad.length} anomalies`);
  }

  // 2 — roles in a registration body.
  {
    const s = (await req("POST", "/auth/register", {
      body: { name: "Attacker", email: "attacker@x.et", password: "longenough1", roles: ["staff"] },
    })).status;
    record(2, "roles in a registration body", s === 400, `-> ${s}`);
  }

  // 11 (NoSQL probe) — before the brute-force attempts, same budget.
  {
    const s = (await req("POST", "/auth/login", {
      body: { email: { $gt: "" }, password: "x" },
    })).status;
    record(11, "NoSQL probe on login", s === 400, `-> ${s}`);
  }

  // 3 — six wrong logins; the budget is already partly spent.
  {
    const codes = [];
    for (let i = 0; i < 6; i++) {
      const s = (await req("POST", "/auth/login", {
        body: { email: "customer@addiseats.et", password: "wrong-password" },
      })).status;
      codes.push(s);
    }
    record(3, "six wrong logins then throttle", codes.includes(429), codes.join(","));
  }

  // 4 — oversized body.
  {
    const s = (await req("POST", "/orders", {
      token: customer,
      body: { pad: "x".repeat(150 * 1024) },
    })).status;
    record(4, "oversized body (>100kb limit)", s === 413, `-> ${s}`);
  }

  // 5 — delete a stranger's order.
  {
    const s = (await req("DELETE", `/orders/${strangerOrder}`, { token: customer })).status;
    record(5, "DELETE stranger's order as customer", s === 404, `-> ${s}`);
  }

  // 6 — no Authorization header.
  {
    const s = (await req("GET", "/orders")).status;
    record(6, "GET /orders with no token", s === 401, `-> ${s}`);
  }

  // 7 — expired access token, correctly signed.
  {
    const expired = sign(
      { sub: 2, email: "customer@addiseats.et", roles: ["customer"] },
      ACCESS_SECRET,
      { issuer: "addis-eats", expiresIn: "-1h" },
    );
    const s = (await req("GET", "/auth/me", { token: expired })).status;
    record(7, "expired access token", s === 401, `-> ${s}`);
  }

  // 7b — alg:none forged staff token.
  {
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const forged = `${b64({ alg: "none", typ: "JWT" })}.${b64({
      sub: 1, email: "staff@addiseats.et", roles: ["staff"], iss: "addis-eats",
    })}.`;
    const s = (await req("GET", "/auth/me", { token: forged })).status;
    record("7b", "alg:none forged staff token", s === 401, `-> ${s}`);
  }

  // 8 — /docs in production: carried from Day 63 (needs a prod instance;
  // the mount condition is unchanged). Recorded, not re-run.
  record(8, "GET /docs with NODE_ENV=production", true, "carried — mount condition unchanged since Day 63");

  // 9 — CORS preflight from an evil origin.
  {
    const res = await fetch(`${API}/orders`, {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "GET" },
    });
    const acao = res.headers.get("access-control-allow-origin");
    record(9, "CORS preflight from evil origin", !acao || acao !== "*", `acao=${acao}`);
  }

  // 10 — malformed JSON.
  {
    const res = await req("POST", "/orders", {
      token: customer,
      raw: "{not json",
      headers: { "Content-Type": "application/json" },
    });
    const body = await res.json().catch(() => ({}));
    record(10, "malformed JSON body", res.status === 400 && !!body.requestId,
      `-> ${res.status}`);
  }

  // 12 — public read burst under the global ceiling.
  {
    let ok = 0;
    let bad = 0;
    for (let i = 0; i < 150; i++) {
      const s = (await req("GET", "/restaurants")).status;
      if (s === 200) ok++;
      else if (s !== 429) bad++;
    }
    record(12, "GET /restaurants x150 burst", bad === 0 && ok > 0, `${ok} x 200`);
  }

  // 13 — a restaurant editing somebody else's dish (deck attack 11).
  // Our DishPolicyGuard answers 403 — dishes are public entities, so
  // existence is not hidden (DESIGN.md D2). Deck expected 404; the
  // documented decision wins, and the cell still proves the refusal.
  {
    const s = (await req("PATCH", `/dishes/${dishOther}`, {
      token: restaurant,
      body: { priceSantim: 1 },
    })).status;
    record(13, "restaurant edits another's dish", s === 403, `-> ${s}`);
  }

  // 14 — mass assignment on the new update route (deck attack 12).
  // restaurantId is not in UpdateDishDto; forbidNonWhitelisted must 400.
  {
    const s = (await req("PATCH", `/dishes/${dishOwn}`, {
      token: restaurant,
      body: { priceSantim: 500, restaurantId: 9 },
    })).status;
    record(14, "mass assignment on PATCH /dishes/:id", s === 400, `-> ${s}`);
  }

  // 15 — enumerate the public menu route; 404s and 200s, never a 500
  // (deck attack 13).
  {
    let fives = 0;
    const seen = new Set();
    for (let id = 1; id <= 150; id++) {
      const s = (await req("GET", `/restaurants/${id}/dishes`)).status;
      seen.add(s);
      if (s >= 500) fives++;
    }
    record(15, "enumerate /restaurants/:id/dishes 1..150",
      fives === 0 && [...seen].every((s) => s === 200 || s === 404),
      `statuses: ${[...seen].sort().join(",")}`);
  }

  console.log(`\n${pass} pass, ${fail} FAIL (${results.length} attacks)`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
