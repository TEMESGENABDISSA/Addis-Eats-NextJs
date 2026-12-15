import { Injectable } from "@nestjs/common";
import { join } from "node:path";
import { Worker } from "node:worker_threads";

@Injectable()
export class DevService {
  // Synchronous burn — this IS the blocking operation. While it runs,
  // the event loop serves nobody: watch loopP99Ms spike and a concurrent
  // GET /health stall.
  block(ms: number): { blockedMs: number; iterations: number } {
    const end = Date.now() + ms;
    let iterations = 0;
    while (Date.now() < end) {
      iterations++;
    }
    return { blockedMs: ms, iterations };
  }

  // Same work, on a worker thread — real parallelism. The loop stays
  // free; loopP99Ms stays flat.
  blockInWorker(ms: number): Promise<{ done: boolean; ms: number }> {
    return new Promise((resolve, reject) => {
      // __dirname is dist/dev at runtime — the compiled worker sits
      // next to this file.
      const worker = new Worker(join(__dirname, "busy.worker.js"), {
        workerData: { ms },
      });
      worker.on("message", resolve);
      worker.on("error", reject);
      worker.on("exit", (code) => {
        if (code !== 0) reject(new Error(`worker exited ${code}`));
      });
    });
  }
}
