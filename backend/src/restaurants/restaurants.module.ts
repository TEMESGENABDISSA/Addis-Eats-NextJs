import { Module } from "@nestjs/common";
import { RestaurantsController } from "./restaurants.controller";
import { RestaurantsService } from "./restaurants.service";
import { InMemoryRestaurantRepository, RESTAURANT_REPOSITORY } from "./restaurants.repository";
import { DishesModule } from "../dishes/dishes.module";
import { OrdersModule } from "../orders/orders.module";
import { StorageModule } from "../storage/storage.module";

@Module({
  imports: [DishesModule, OrdersModule, StorageModule],
  controllers: [RestaurantsController],
  providers: [
    RestaurantsService,
    {
      provide: RESTAURANT_REPOSITORY,
      useClass: InMemoryRestaurantRepository,
    },
  ],
  // RESTAURANT_REPOSITORY exported for the orphan sweep (JobsModule).
  exports: [RestaurantsService, RESTAURANT_REPOSITORY],
})
export class RestaurantsModule {}
