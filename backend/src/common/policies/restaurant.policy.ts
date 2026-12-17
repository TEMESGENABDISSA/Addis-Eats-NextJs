import { Injectable } from "@nestjs/common";
import { Restaurant } from "../../restaurants/restaurant.types";
import { AuthUser } from "./order.policy";

export type RestaurantAction = "manage" | "viewOrders";

@Injectable()
export class RestaurantPolicy {
  can(user: AuthUser, action: RestaurantAction, restaurant: Restaurant): boolean {
    if (user.roles.includes("staff")) return true;

    switch (action) {
      case "manage":
      case "viewOrders":
        // A restaurant account sees only its own record — orders included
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
