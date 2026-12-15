import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { RestaurantsService } from "../../restaurants/restaurants.service";
import { RestaurantPolicy, RestaurantAction } from "../policies/restaurant.policy";
import { AuthUser } from "../policies/order.policy";
import { RESTAURANT_POLICY_KEY } from "../decorators/check-restaurant-policy.decorator";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator";

@Injectable()
export class RestaurantPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly restaurants: RestaurantsService,
    private readonly policy: RestaurantPolicy,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const action = this.reflector.get<RestaurantAction>(
      RESTAURANT_POLICY_KEY,
      context.getHandler(),
    );
    if (!action) return true;

    const req = context.switchToHttp().getRequest();
    const user: AuthUser = req.user;
    const restaurantId = Number(req.params.id);

    // Throws 404 when the restaurant does not exist
    const restaurant = this.restaurants.findOne(restaurantId);
    req.restaurant = restaurant;

    // Restaurants are public entities (the menu is marketing), so a failed
    // policy is a 403 — existence is not a secret here.
    if (!this.policy.can(user, action, restaurant)) {
      throw new ForbiddenException("Insufficient permissions for this restaurant");
    }

    return true;
  }
}
