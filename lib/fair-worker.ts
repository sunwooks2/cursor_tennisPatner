import { findFairestSeed } from "@/lib/fair-schedule";
import { generateSchedule } from "@/lib/schedule";
import type { ScheduleInput } from "@/lib/types";

/** 대진 비교는 오래 걸릴 수 있어 화면과 분리해 계산 */
self.onmessage = (event: MessageEvent<{ input: ScheduleInput; firstSeed: number }>) => {
  const { input, firstSeed } = event.data;
  self.postMessage(findFairestSeed((seed) => generateSchedule(input, seed), firstSeed));
};
