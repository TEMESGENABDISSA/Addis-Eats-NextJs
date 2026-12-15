import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Socket } from "socket.io";
import { JwtPayload } from "../../auth/strategies/jwt.strategy";
import { AuthUser } from "../policies/order.policy";
import { UserRole } from "../../users/user.types";

// A socket authenticates once, in the handshake — the token arrives in
// handshake.auth (not ?token=, which lands in access logs), is verified
// with the same secret and algorithm as HTTP, and then the connection
// lives until it drops. client.data.user is its request context.
@Injectable()
export class WsAuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async fromHandshake(client: Socket): Promise<AuthUser | null> {
    const token = client.handshake.auth?.token;
    if (typeof token !== "string" || !token) return null;

    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.getOrThrow("JWT_ACCESS_SECRET"),
        algorithms: ["HS256"],
        issuer: "addis-eats",
      });
      if (!payload.sub) return null;
      return {
        id: payload.sub,
        email: payload.email,
        roles: payload.roles as UserRole[],
        restaurantId: payload.restaurantId,
      };
    } catch {
      return null; // expired, forged, or malformed
    }
  }
}
