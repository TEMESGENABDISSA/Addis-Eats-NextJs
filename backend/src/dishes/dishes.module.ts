import { Module } from "@nestjs/common";
import { DishesController } from "./dishes.controller";
import { DishesService } from "./dishes.service";
import { InMemoryDishRepository, DISH_REPOSITORY } from "./dishes.repository";
import { InMemoryRestaurantRepository, RESTAURANT_REPOSITORY } from "../restaurants/restaurants.repository";
import { StorageModule } from "../storage/storage.module";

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
  ],
  // DISH_REPOSITORY exported for the orphan sweep (JobsModule) — it must
  // read the same instance DishesService writes images to.
  exports: [DishesService, DISH_REPOSITORY],
})
export class DishesModule {}
