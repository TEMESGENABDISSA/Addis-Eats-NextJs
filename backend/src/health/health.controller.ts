import { Controller, Get } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import { Public } from "../common/decorators/public.decorator";

@Controller("health")
export class HealthController {
  // Load balancers poll this from one address — it must never be throttled
  // or JWT-protected, or the platform concludes the API is down (API4).
  @Public()
  @SkipThrottle()
  @Get()
  health() {
    return { ok: true };
  }
}
