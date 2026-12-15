import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { ScheduleModule } from "@nestjs/schedule";
import { OrdersModule } from "../orders/orders.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { SupportModule } from "../support/support.module";
import { DishesModule } from "../dishes/dishes.module";
import { RestaurantsModule } from "../restaurants/restaurants.module";
import { StorageModule } from "../storage/storage.module";
import { QUEUES } from "../common/queues";
import { NotificationsProcessor } from "./notifications.processor";
import { AiProcessor } from "./ai.processor";
import { MaintenanceProcessor } from "./maintenance.processor";
import { MaintenanceService } from "./maintenance.service";

// The consumer side of every queue. Producers live in the feature
// modules next to the code that creates the work; everything that
// drains a queue lives here so retries, logging and the sweep share one
// place. Imports are a sink — nothing imports JobsModule, so no cycles.
@Module({
  imports: [
    ScheduleModule.forRoot(),
    BullModule.registerQueue({ name: QUEUES.maintenance }),
    OrdersModule,
    NotificationsModule,
    SupportModule,
    DishesModule,
    RestaurantsModule,
    StorageModule,
  ],
  providers: [
    NotificationsProcessor,
    AiProcessor,
    MaintenanceProcessor,
    MaintenanceService,
  ],
})
export class JobsModule {}
