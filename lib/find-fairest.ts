import type { FairestResult } from "@/lib/fair-schedule";
import type { ScheduleInput } from "@/lib/types";

export function findFairestInBackground(input: ScheduleInput, firstSeed: number): Promise<FairestResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./fair-worker.ts", import.meta.url));
    worker.onmessage = (event: MessageEvent<FairestResult>) => {
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || "fair_worker_failed"));
    };
    worker.postMessage({ input, firstSeed });
  });
}
