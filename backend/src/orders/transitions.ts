import { OrderStatus } from "./order.types";
import { UserRole } from "../users/user.types";

// The status machine as data — DESIGN.md §2 drawn as one object.
// Six legal transitions; DELIVERED and CANCELLED are terminal. Each
// entry names the roles allowed to *initiate* the move; resource-level
// scope (assigned courier, owning restaurant) stays in OrderPolicy.
export interface Transition {
  to: OrderStatus;
  roles: UserRole[];
}

export const TRANSITIONS: Record<OrderStatus, readonly Transition[]> = {
  PENDING: [
    { to: "PREPARING", roles: ["restaurant"] },
    { to: "CANCELLED", roles: ["customer", "restaurant"] },
  ],
  PREPARING: [
    { to: "ON_THE_WAY", roles: ["courier"] },
    { to: "CANCELLED", roles: ["restaurant"] },
  ],
  ON_THE_WAY: [{ to: "DELIVERED", roles: ["courier"] }],
  DELIVERED: [],
  CANCELLED: [],
};

// Staff bypass the role list but never the state machine: an illegal
// pair is illegal for everyone.
export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  roles: readonly UserRole[],
): boolean {
  const t = TRANSITIONS[from].find((x) => x.to === to);
  if (!t) return false;
  if (roles.includes("staff")) return true;
  return t.roles.some((r) => roles.includes(r));
}
