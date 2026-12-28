import {
  DURATION_STEP_HOURS,
  MIN_DURATION_HOURS,
  fitsInDay,
  getDurationHours,
} from "@/lib/schedule-duration";

interface DurationStepperProps {
  startTime: string;
  endTime: string;
  onChange: (hours: number) => void;
}

/** 진행시간을 30분씩 조절. 종료시간을 직접 바꿔 어중간하면 가까운 30분 단위로 맞춤 */
export function DurationStepper({ startTime, endTime, onChange }: DurationStepperProps) {
  const hours = getDurationHours(startTime, endTime);
  const steps = (hours ?? 0) / DURATION_STEP_HOURS;
  const lower = Math.max(MIN_DURATION_HOURS, (Math.ceil(steps - 1e-9) - 1) * DURATION_STEP_HOURS);
  const upper = Math.max(MIN_DURATION_HOURS, (Math.floor(steps + 1e-9) + 1) * DURATION_STEP_HOURS);
  const buttonClass = "stepper-btn flex w-11 shrink-0 items-center justify-center text-lg font-semibold";

  return (
    <div role="group" aria-label="진행시간" className="min-w-0">
      <span className="setup-grid__label">진행시간</span>
      <div className="stepper-control flex overflow-hidden rounded-xl border border-[var(--line)] bg-white">
        <button
          type="button"
          aria-label="진행시간 30분 줄이기"
          disabled={hours === null || hours <= MIN_DURATION_HOURS}
          onClick={() => onChange(lower)}
          className={`${buttonClass} border-r border-[var(--line)]`}
        >
          −
        </button>
        <output className="flex h-[2.625rem] min-w-0 flex-1 items-center justify-center whitespace-nowrap text-[0.92rem]">
          {hours === null ? "-" : `${Number(hours.toFixed(2))}시간`}
        </output>
        <button
          type="button"
          aria-label="진행시간 30분 늘리기"
          disabled={!startTime || !fitsInDay(startTime, upper)}
          onClick={() => onChange(upper)}
          className={`${buttonClass} border-l border-[var(--line)]`}
        >
          +
        </button>
      </div>
    </div>
  );
}
