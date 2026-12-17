import { Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module";
import { DishesModule } from "../dishes/dishes.module";
import {
  InMemoryRestaurantRepository,
  RESTAURANT_REPOSITORY,
} from "../restaurants/restaurants.repository";
import { MAILER } from "./mailer.interface";
import { ConsoleMailerService } from "./console-mailer.service";
import { SmtpMailerService } from "./smtp-mailer.service";
import { NotificationsService } from "./notifications.service";
import { env } from "../config/env";

@Module({
  imports: [UsersModule, DishesModule],
  providers: [
    NotificationsService,
    // Fourth time, same shape: repository, storage, mailer — an interface,
    // a fake for development, a real implementation for production, and
    // one provider entry deciding which is in use. MAIL_FROM must be a
    // domain you control with SPF/DKIM/DMARC or nothing you send is read.
    {
      provide: MAILER,
      useClass:
        env.NODE_ENV === "production"
          ? SmtpMailerService
          : ConsoleMailerService,
    },
    // Restaurant names only. Self-provided like DishesModule does, so this
    // module never imports RestaurantsModule — which would close a cycle
    // through OrdersModule.
    {
      provide: RESTAURANT_REPOSITORY,
      useClass: InMemoryRestaurantRepository,
    },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
