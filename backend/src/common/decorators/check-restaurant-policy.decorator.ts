import { SetMetadata } from "@nestjs/common";
import { RestaurantAction } from "../policies/restaurant.policy";

export const RESTAURANT_POLICY_KEY = "restaurantPolicy";
export const CheckRestaurantPolicy = (action: RestaurantAction) =>
  SetMetadata(RESTAURANT_POLICY_KEY, action);
