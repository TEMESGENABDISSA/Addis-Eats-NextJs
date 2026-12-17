import { Injectable } from "@nestjs/common";
import { Dish } from "../../dishes/dish.types";
import { AuthUser } from "./order.policy";

export type DishAction = "manage";

@Injectable()
export class DishPolicy {
  can(user: AuthUser, action: DishAction, dish: Dish): boolean {
    if (user.roles.includes("staff")) return true;

    switch (action) {
      case "manage":
        // A restaurant manages only dishes on its own menu
        return (
          user.roles.includes("restaurant") &&
          user.restaurantId === dish.restaurantId
        );
      default: {
        const unreachable: never = action;
        return unreachable;
      }
    }
  }

  // POST /dishes has no :id for the guard to load — the ownership question
  // is asked of the restaurantId in the body instead. Same rule as
  // "manage": staff anywhere, a restaurant only on its own menu.
  canCreate(user: AuthUser, restaurantId: number): boolean {
    if (user.roles.includes("staff")) return true;
    return (
      user.roles.includes("restaurant") && user.restaurantId === restaurantId
    );
  }
}
