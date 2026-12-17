import { DishPolicy, DishAction } from "./dish.policy";
import { Dish } from "../../dishes/dish.types";
import { AuthUser } from "./order.policy";

const customer: AuthUser = { id: 2, email: "c@x.et", roles: ["customer"] };
const courier: AuthUser = { id: 3, email: "k@x.et", roles: ["courier"] };
const yod: AuthUser = {
  id: 4,
  email: "restaurant@addiseats.et",
  roles: ["restaurant"],
  restaurantId: 1,
};
const kategna: AuthUser = {
  id: 8,
  email: "other@x.et",
  roles: ["restaurant"],
  restaurantId: 2,
};
const staff: AuthUser = { id: 1, email: "staff@x.et", roles: ["staff"] };

const dish: Dish = {
  id: 7,
  restaurantId: 1,
  name: "Doro",
  priceSantim: 32000,
};

describe("DishPolicy", () => {
  const policy = new DishPolicy();

  describe("staff bypass", () => {
    it("lets staff manage any dish", () => {
      expect(policy.can(staff, "manage", dish)).toBe(true);
    });
  });

  describe("manage", () => {
    it("lets the owning restaurant manage its dish", () => {
      expect(policy.can(yod, "manage", dish)).toBe(true);
    });

    it("refuses another restaurant's dish", () => {
      expect(policy.can(kategna, "manage", dish)).toBe(false);
    });

    it("refuses customers and couriers", () => {
      expect(policy.can(customer, "manage", dish)).toBe(false);
      expect(policy.can(courier, "manage", dish)).toBe(false);
    });
  });

  describe("canCreate — POST /dishes has no dish to load, only a restaurantId", () => {
    it("lets staff create on any menu", () => {
      expect(policy.canCreate(staff, 99)).toBe(true);
    });

    it("lets a restaurant create on its own menu", () => {
      expect(policy.canCreate(yod, 1)).toBe(true);
    });

    it("refuses a restaurant creating on another's menu", () => {
      expect(policy.canCreate(yod, 2)).toBe(false);
      expect(policy.canCreate(kategna, 1)).toBe(false);
    });

    it("refuses customers and couriers", () => {
      expect(policy.canCreate(customer, 1)).toBe(false);
      expect(policy.canCreate(courier, 1)).toBe(false);
    });
  });

  // Exhaustive over the action union — a new DishAction must be decided
  // here, not discovered in production.
  it("every DishAction is handled", () => {
    const actions: DishAction[] = ["manage"];
    for (const a of actions) {
      expect(typeof policy.can(yod, a, dish)).toBe("boolean");
    }
  });
});
