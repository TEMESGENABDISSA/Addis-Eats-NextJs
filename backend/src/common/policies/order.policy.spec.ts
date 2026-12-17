import { OrderPolicy, AuthUser, OrderAction } from "./order.policy";
import { Order } from "../../orders/order.types";

const almaz: AuthUser = { id: 2, email: "customer@addiseats.et", roles: ["customer"] };
const customer2: AuthUser = { id: 5, email: "customer2@addiseats.et", roles: ["customer"] };
const courier: AuthUser = { id: 3, email: "courier@addiseats.et", roles: ["courier"] };
const staff: AuthUser = { id: 1, email: "staff@addiseats.et", roles: ["staff"] };

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 1,
    customerId: almaz.id,
    customerName: "Almaz",
    area: "Bole",
    status: "PENDING",
    restaurantId: 1,
    lines: [{ dishId: 1, quantity: 1 }],
    totalSantim: 32000,
    ...overrides,
  };
}

describe("OrderPolicy", () => {
  const policy = new OrderPolicy();

  describe("staff bypass", () => {
    it("lets staff do everything", () => {
      const stranger = order({ customerId: 99, courierId: 99, status: "DELIVERED" });
      for (const action of ["read", "cancel", "updateStatus"] as OrderAction[]) {
        expect(policy.can(staff, action, stranger)).toBe(true);
      }
    });
  });

  describe("read", () => {
    it("lets the customer read their own order", () => {
      expect(policy.can(almaz, "read", order())).toBe(true);
    });

    it("refuses a stranger's order", () => {
      expect(policy.can(customer2, "read", order())).toBe(false);
    });

    it("lets the assigned courier read the order", () => {
      const assigned = order({ status: "ON_THE_WAY", courierId: courier.id });
      expect(policy.can(courier, "read", assigned)).toBe(true);
    });

    it("refuses a courier who is not assigned", () => {
      const assigned = order({ status: "ON_THE_WAY", courierId: 99 });
      expect(policy.can(courier, "read", assigned)).toBe(false);
    });
  });

  describe("cancel", () => {
    it("lets the owner cancel a PENDING order", () => {
      expect(policy.can(almaz, "cancel", order({ status: "PENDING" }))).toBe(true);
    });

    it("refuses cancel once the order is ON_THE_WAY", () => {
      const moving = order({ status: "ON_THE_WAY" });
      expect(policy.can(almaz, "cancel", moving)).toBe(false);
    });

    it("refuses cancel by a stranger even while PENDING", () => {
      expect(policy.can(customer2, "cancel", order({ status: "PENDING" }))).toBe(false);
    });

    it("refuses cancel by the assigned courier", () => {
      const assigned = order({ status: "PENDING", courierId: courier.id });
      expect(policy.can(courier, "cancel", assigned)).toBe(false);
    });
  });

  describe("updateStatus", () => {
    it("lets the assigned courier update an ON_THE_WAY order", () => {
      const moving = order({ status: "ON_THE_WAY", courierId: courier.id });
      expect(policy.can(courier, "updateStatus", moving)).toBe(true);
    });

    it("refuses updateStatus by a courier on an unassigned order", () => {
      const moving = order({ status: "ON_THE_WAY", courierId: 99 });
      expect(policy.can(courier, "updateStatus", moving)).toBe(false);
    });

    it("refuses updateStatus by the customer on their own order", () => {
      const moving = order({ status: "ON_THE_WAY", courierId: courier.id });
      expect(policy.can(almaz, "updateStatus", moving)).toBe(false);
    });

    it("lets the assigned courier touch a DELIVERED order — state legality is the transition table's job", () => {
      // updateStatus in the policy answers resource scope only. Whether
      // DELIVERED->anything is legal is canTransition's question, covered
      // exhaustively in orders/transitions.spec.ts.
      const done = order({ status: "DELIVERED", courierId: courier.id });
      expect(policy.can(courier, "updateStatus", done)).toBe(true);
    });

    it("lets the owning restaurant touch its orders' status", () => {
      const restaurant: AuthUser = {
        id: 9,
        email: "restaurant@addiseats.et",
        roles: ["restaurant"],
        restaurantId: 1,
      };
      expect(policy.can(restaurant, "updateStatus", order({ status: "PENDING" }))).toBe(true);
      const other = order({ restaurantId: 2 });
      expect(policy.can(restaurant, "updateStatus", other)).toBe(false);
    });
  });
});
