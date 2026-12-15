import {
  Injectable,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from "@nestjs/common";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";

// Day 68's measuring stick. Handler duration (LoggingInterceptor) says
// which route is slow; loop lag says whether it is slowing EVERYONE
// else down. p99 under ~10ms is healthy, 50–200ms means something is
// blocking, over 1s users are seeing it.
@Injectable()
export class LoopLagMonitor
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly histogram = monitorEventLoopDelay({ resolution: 20 });
  private timer?: NodeJS.Timeout;

  constructor(@InjectPinoLogger() private readonly logger: PinoLogger) {}

  onApplicationBootstrap(): void {
    this.histogram.enable();
    this.timer = setInterval(() => {
      this.logger.info(
        {
          loopMeanMs: +(this.histogram.mean / 1e6).toFixed(1),
          loopP99Ms: +(this.histogram.percentile(99) / 1e6).toFixed(1),
        },
        "Event loop lag",
      );
      this.histogram.reset();
    }, 10_000);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
    this.histogram.disable();
  }
}
