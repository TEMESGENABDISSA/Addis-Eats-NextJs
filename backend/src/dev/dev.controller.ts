import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { DevService } from "./dev.service";
import { Public } from "../common/decorators/public.decorator";

// Dev-only module — AppModule only imports it outside production.
// Exists to demonstrate, with the loop-lag metric, the difference
// between work that blocks the event loop and work on a worker thread.
@ApiTags("dev")
@Controller("dev")
export class DevController {
  constructor(private readonly dev: DevService) {}

  @Get("block")
  @Public()
  @ApiOperation({
    summary: "[dev] Busy-loop inline — spikes event-loop lag",
  })
  block(@Query("ms") ms = "1000") {
    return this.dev.block(Math.min(Number(ms) || 1000, 5000));
  }

  @Get("block-worker")
  @Public()
  @ApiOperation({
    summary: "[dev] Same busy-loop on a worker thread — lag stays flat",
  })
  async blockWorker(@Query("ms") ms = "1000") {
    return this.dev.blockInWorker(Math.min(Number(ms) || 1000, 5000));
  }
}
