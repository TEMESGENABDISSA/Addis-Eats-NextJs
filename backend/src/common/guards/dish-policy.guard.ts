import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { DishesService } from "../../dishes/dishes.service";
import { DishPolicy, DishAction } from "../policies/dish.policy";
import { AuthUser } from "../policies/order.policy";
import { DISH_POLICY_KEY } from "../decorators/check-dish-policy.decorator";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator";

@Injectable()
export class DishPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dishes: DishesService,
    private readonly policy: DishPolicy,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const action = this.reflector.get<DishAction>(
      DISH_POLICY_KEY,
      context.getHandler(),
    );
    if (!action) return true;

    const req = context.switchToHttp().getRequest();
    const user: AuthUser = req.user;
    const dishId = Number(req.params.id);

    // Throws 404 when the dish does not exist
    const dish = this.dishes.findOne(dishId);
    req.dish = dish;

    if (!this.policy.can(user, action, dish)) {
      throw new ForbiddenException("Insufficient permissions for this dish");
    }

    return true;
  }
}
