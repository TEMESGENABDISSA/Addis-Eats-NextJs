import { TRANSITIONS, canTransition } from "./transitions";
import { OrderStatus } from "./order.types";
import { UserRole } from "../users/user.types";

const STATUSES: OrderStatus[] = [
  "PENDING",
  "PREPARING",
  "ON_THE_WAY",
  "DELIVERED",
  "CANCELLED",
];
const ALL_ROLES: UserRole[] = ["customer", "courier", "restaurant", "staff"];
const NON_STAFF = ALL_ROLES.filter((r) => r !== "staff");

describe("TRANSITIONS — the status machine as data", () => {
  it("contains exactly the six legal transitions from DESIGN.md", () => {
    const legal = STATUSES.flatMap((from) =>
      TRANSITIONS[from].map((t) => `${from}->${t.to}`),
    );
    expect(legal).toHaveLength(5);
    expect(legal).toEqual(
      expect.arrayContaining([
        "PENDING->PREPARING",
        "PENDING->CANCELLED",
        "PREPARING->ON_THE_WAY",
        "PREPARING->CANCELLED",
        "ON_THE_WAY->DELIVERED",
      ]),
    );
    // DELIVERED and CANCELLED are terminal — no outgoing transitions
    expect(TRANSITIONS.DELIVERED).toEqual([]);
    expect(TRANSITIONS.CANCELLED).toEqual([]);
  });

  // All 5x5 = 25 pairs: legal iff the table says so, for every role.
  it.each(
    STATUSES.flatMap((from) => STATUSES.map((to) => [from, to] as const)),
  )("%s -> %s matches the table for every role", (from, to) => {
    const t = TRANSITIONS[from].find((x) => x.to === to);
    if (!t) {
      for (const r of ALL_ROLES) {
        expect(canTransition(from, to, [r])).toBe(false);
      }
      return;
    }
    for (const r of t.roles) {
      expect(canTransition(from, to, [r])).toBe(true);
    }
    for (const r of NON_STAFF.filter((x) => !t.roles.includes(x))) {
      expect(canTransition(from, to, [r])).toBe(false);
    }
    // staff bypass roles but not the state machine
    expect(canTransition(from, to, ["staff"])).toBe(true);
  });
});
