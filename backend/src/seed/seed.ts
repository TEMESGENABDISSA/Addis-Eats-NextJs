import { NestFactory } from "@nestjs/core";
import { AppModule } from "../app.module";
import {
  USER_REPOSITORY,
  UserRepository,
} from "../users/user.repository";
import { User, UserRole } from "../users/user.types";
import {
  ORDER_REPOSITORY,
  OrderRepository,
} from "../orders/order.repository";
import { OrderStatus } from "../orders/order.types";
import {
  RESTAURANT_REPOSITORY,
  RestaurantRepository,
} from "../restaurants/restaurants.repository";
import {
  DISH_REPOSITORY,
  DishRepository,
} from "../dishes/dishes.repository";
import {
  SUPPORT_MESSAGE_REPOSITORY,
  SupportMessageRepository,
} from "../support/support.repository";

// npm run seed — produces the demonstrable dataset in one command.
//
// The in-memory repositories already self-seed on construction, so this
// script's job today is to *verify and extend*: it boots the real
// application context, checks every role, customer, order status and the
// pending support message exist, and adds whatever is missing. Every
// check is by natural key (email, status, marker text), so running it
// twice changes nothing — it is idempotent by inspection, not by wipe.
//
// Module 5 rewrites the repositories behind these same interfaces; this
// file does not change, which is the point of coding to the interface.

// argon2id hash of "password123" — the same hash the repository seeds
// already use, so a user created here here is indistinguishable.
const SEED_PASSWORD_HASH =
  "$argon2id$v=19$m=65536,t=3,p=4$LhTNYp46m77pIAUbQNZW7A$Lu8t+4lfWeece7dRLnNoyEI2JnK+lQGmi4w6zfnmQkk";

const REQUIRED_ACCOUNTS: { email: string; roles: UserRole[]; restaurantId?: number }[] = [
  { email: "customer@addiseats.et", roles: ["customer"] },
  { email: "customer2@addiseats.et", roles: ["customer"] }, // second customer: ownership tests need two
  { email: "courier@addiseats.et", roles: ["courier"] },
  { email: "restaurant@addiseats.et", roles: ["restaurant"], restaurantId: 1 },
  { email: "staff@addiseats.et", roles: ["staff"] },
];

const REQUIRED_STATUSES: OrderStatus[] = [
  "PENDING",
  "PREPARING",
  "ON_THE_WAY",
  "DELIVERED",
  "CANCELLED",
];

// Marker text doubles as the idempotency key for the support message.
const SEED_SUPPORT_TEXT =
  "seed: my injera arrived cold and the driver never called — is anyone there?";

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn", "log"],
  });

  try {
    const users = app.get<UserRepository>(USER_REPOSITORY);
    const orders = app.get<OrderRepository>(ORDER_REPOSITORY);
    const restaurants = app.get<RestaurantRepository>(RESTAURANT_REPOSITORY);
    const dishes = app.get<DishRepository>(DISH_REPOSITORY);
    const support = app.get<SupportMessageRepository>(
      SUPPORT_MESSAGE_REPOSITORY,
    );

    // --- accounts: one per role, two customers -------------------------
    let createdUsers = 0;
    for (const acct of REQUIRED_ACCOUNTS) {
      if (users.findByEmail(acct.email)) continue;
      const user: Omit<User, "id"> = {
        email: acct.email,
        passwordHash: SEED_PASSWORD_HASH,
        roles: acct.roles,
        restaurantId: acct.restaurantId,
      };
      users.create(user);
      createdUsers++;
    }

    // --- catalog sanity: the menus the orders point at ------------------
    const restaurantCount = restaurants.all().length;
    const dishCount = dishes.all().length;
    if (restaurantCount === 0 || dishCount === 0) {
      throw new Error(
        `Catalog is empty (restaurants=${restaurantCount}, dishes=${dishCount}) — ` +
          "repository seeds did not run; refusing to seed orders against nothing.",
      );
    }

    // --- orders: one in every status, so a demo can show a transition --
    // succeeding and failing without waiting for the state machine.
    const customer = users.findByEmail("customer@addiseats.et");
    const customer2 = users.findByEmail("customer2@addiseats.et");
    let createdOrders = 0;
    for (const status of REQUIRED_STATUSES) {
      if (orders.all().some((o) => o.status === status)) continue;
      orders.save({
        id: 0,
        customerId: customer?.id ?? customer2?.id ?? 2,
        customerName: "Seed",
        area: "Bole",
        status,
        restaurantId: 1,
        lines: [{ dishId: 1, quantity: 1 }],
        totalSantim: 32000,
      });
      createdOrders++;
    }

    // --- support: one unclassified message for the AI triage path -------
    let createdSupport = 0;
    if (!support.all().some((m) => m.text === SEED_SUPPORT_TEXT)) {
      support.save({
        id: 0,
        text: SEED_SUPPORT_TEXT,
        status: "pending",
        createdAt: new Date().toISOString(),
      });
      createdSupport++;
    }

    console.log(
      [
        "Seed complete.",
        `  accounts:  ${users.all().length} total, ${createdUsers} created`,
        `  catalog:   ${restaurantCount} restaurants, ${dishCount} dishes`,
        `  orders:    ${orders.all().length} total across ${REQUIRED_STATUSES.join("/")}, ${createdOrders} created`,
        `  support:   ${support.all().length} messages, ${createdSupport} created`,
        "  password for every seeded account: password123",
      ].join("\n"),
    );
  } finally {
    await app.close();
  }
}

bootstrap().catch((err) => {
  console.error("Seed failed:", err);
  process.exitCode = 1;
});
