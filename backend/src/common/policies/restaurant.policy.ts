import { Injectable } from "@nestjs/common";
import { Restaurant } from "../../restaurants/restaurant.types";
import { AuthUser } from "./order.policy";

export type RestaurantAction = "manage";

@Injectable()
export class RestaurantPolicy {
  can(user: AuthUser, action: RestaurantAction, restaurant: Restaurant): boolean {
    if (user.roles.includes("staff")) return true;

    switch (action) {
      case "manage":
        // A restaurant manages only its own record
        return (
          user.roles.includes("restaurant") &&
          user.restaurantId === restaurant.id
        );
      default: {
        const unreachable: never = action;
        return unreachable;
      }
    }
  }
}
