import { Injectable } from "@nestjs/common";
import { Order } from "../../orders/order.types";
import { UserRole } from "../../users/user.types";

export type OrderAction = "read" | "cancel" | "updateStatus";

export interface AuthUser {
  id: number;
  email: string;
  roles: UserRole[];
  restaurantId?: number;
}

@Injectable()
export class OrderPolicy {
  can(user: AuthUser, action: OrderAction, order: Order): boolean {
    // Staff bypass everything
    if (user.roles.includes("staff")) return true;

    switch (action) {
      case "read":
        // Customer can read their own orders
        // Courier can read orders assigned to them
        return order.customerId === user.id || order.courierId === user.id;

      case "cancel":
        // Customer can cancel their own orders, but only while PENDING
        return order.customerId === user.id && order.status === "PENDING";

      case "updateStatus":
        // Resource scope only — which orders this caller may touch at
        // all. Whether the move itself is legal is the transition
        // table's job in OrdersService.
        if (user.roles.includes("courier")) {
          return order.courierId === user.id;
        }
        if (user.roles.includes("restaurant")) {
          return order.restaurantId === user.restaurantId;
        }
        return false;

      default: {
        const unreachable: never = action;
        return unreachable;
      }
    }
  }
}
