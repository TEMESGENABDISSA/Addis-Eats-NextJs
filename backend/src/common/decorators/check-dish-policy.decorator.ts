import { SetMetadata } from "@nestjs/common";
import { DishAction } from "../policies/dish.policy";

export const DISH_POLICY_KEY = "dishPolicy";
export const CheckDishPolicy = (action: DishAction) =>
  SetMetadata(DISH_POLICY_KEY, action);
