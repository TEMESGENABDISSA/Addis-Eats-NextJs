import { Module } from "@nestjs/common";
import { DishesController } from "./dishes.controller";
import { DishesService } from "./dishes.service";
import { InMemoryDishRepository, DISH_REPOSITORY } from "./dishes.repository";
import { InMemoryRestaurantRepository, RESTAURANT_REPOSITORY } from "../restaurants/restaurants.repository";
import { StorageModule } from "../storage/storage.module";
import { DishPolicy } from "../common/policies/dish.policy";

@Module({
  imports: [StorageModule],
  controllers: [DishesController],
  providers: [
    DishesService,
    {
      provide: DISH_REPOSITORY,
      useClass: InMemoryDishRepository,
    },
    {
      provide: RESTAURANT_REPOSITORY,
      useClass: InMemoryRestaurantRepository,
    },
    // Exported so AppModule's DishPolicyGuard and DishesController share
    // the one instance — the policy is stateless, but one is enough.
    DishPolicy,
  ],
  // DISH_REPOSITORY exported for the orphan sweep (JobsModule) — it must
  // read the same instance DishesService writes images to.
  exports: [DishesService, DISH_REPOSITORY, DishPolicy],
})
export class DishesModule {}
