import { parentPort, workerData } from "node:worker_threads";

// Day 68's comparison worker: the same busy loop the dev controller runs
// inline, on its own thread. workerData is structured-cloned across the
// boundary — cheap here because the payload is one number.
const ms = (workerData as { ms?: number })?.ms ?? 1000;
const end = Date.now() + ms;
let iterations = 0;
while (Date.now() < end) {
  iterations++;
}
parentPort!.postMessage({ done: true, ms, iterations });
