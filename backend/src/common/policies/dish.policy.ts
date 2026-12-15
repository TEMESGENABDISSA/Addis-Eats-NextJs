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
}
