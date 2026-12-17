import { Controller, Get } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import { Public } from "../common/decorators/public.decorator";

@ApiTags("health")
@Controller("health")
export class HealthController {
  // Load balancers poll this from one address — it must never be throttled
  // or JWT-protected, or the platform concludes the API is down (API4).
  @Public()
  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: "Liveness probe" })
  @ApiResponse({ status: 200, description: "Service is up" })
  health() {
    return { ok: true };
  }
}
