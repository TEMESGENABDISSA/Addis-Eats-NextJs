import { User, UserRole } from "./user.types";

export const USER_REPOSITORY = "USER_REPOSITORY";

export interface UserRepository {
  all(): User[];
  byId(id: number): User | undefined;
  findByEmail(email: string): User | undefined;
  create(user: Omit<User, "id">): User;
  setRefreshHash(userId: number, hash: string): void;
  clearRefreshHash(userId: number): void;
}

export class InMemoryUserRepository implements UserRepository {
  private users: Map<number, User> = new Map();
  private nextId = 1;

  constructor() {
    this.seed();
  }

  all(): User[] {
    return Array.from(this.users.values());
  }

  byId(id: number): User | undefined {
    return this.users.get(id);
  }

  findByEmail(email: string): User | undefined {
    return Array.from(this.users.values()).find((u) => u.email === email);
  }

  create(user: Omit<User, "id">): User {
    const id = this.nextId++;
    const newUser: User = { ...user, id };
    this.users.set(id, newUser);
    return newUser;
  }

  setRefreshHash(userId: number, hash: string): void {
    const user = this.users.get(userId);
    if (user) {
      user.refreshHash = hash;
    }
  }

  clearRefreshHash(userId: number): void {
    const user = this.users.get(userId);
    if (user) {
      user.refreshHash = undefined;
    }
  }

  private seed(): void {
    // Seed users for all roles; seed password for all of them is "password123"
    const staffUser: User = {
      id: this.nextId++,
      email: "staff@addiseats.et",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$mT3LxYevU7NbvHUWZz6UNQ$LGn6ZaITmwL8rLEWs267kfBpmKO0Oiwx3clK2hmfdoU",
      roles: ["staff"],
    };
    this.users.set(staffUser.id, staffUser);

    const customerUser: User = {
      id: this.nextId++,
      email: "customer@addiseats.et",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$UgNU2Ciwr4z1h+JPJSodrQ$i5lwT+AmT/D6wo2qtCeT5lCYyICpDLEhS+NPMLQvc2Y",
      roles: ["customer"],
    };
    this.users.set(customerUser.id, customerUser);

    const courierUser: User = {
      id: this.nextId++,
      email: "courier@addiseats.et",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$5GzShoFPyIi7ovLl0B8PXA$Mlla2Kk0cxzOAh1akCBL3ddIkqDN8HiKT8oHJ8ncD4g",
      roles: ["courier"],
    };
    this.users.set(courierUser.id, courierUser);

    const restaurantUser: User = {
      id: this.nextId++,
      email: "restaurant@addiseats.et",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$LhTNYp46m77pIAUbQNZW7A$Lu8t+4lfWeece7dRLnNoyEI2JnK+lQGmi4w6zfnmQkk",
      roles: ["restaurant"],
      restaurantId: 1,
    };
    this.users.set(restaurantUser.id, restaurantUser);

    const customer2User: User = {
      id: this.nextId++,
      email: "customer2@addiseats.et",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$LhTNYp46m77pIAUbQNZW7A$Lu8t+4lfWeece7dRLnNoyEI2JnK+lQGmi4w6zfnmQkk",
      roles: ["customer"],
    };
    this.users.set(customer2User.id, customer2User);
  }
}
