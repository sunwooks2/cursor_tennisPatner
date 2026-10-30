interface NumberStepperBaseProps {
  label: string;
  min: number;
  max?: number;
  highlighted?: boolean;
}

interface RequiredNumberStepperProps extends NumberStepperBaseProps {
  emptyLabel?: undefined;
  value: number;
  onChange: (value: number) => void;
}

/** emptyLabel이 있으면 min 아래로 내릴 때 값이 비고(null) 그 라벨을 표시 */
interface OptionalNumberStepperProps extends NumberStepperBaseProps {
  emptyLabel: string;
  value: number | null;
  onChange: (value: number | null) => void;
}

type NumberStepperProps = RequiredNumberStepperProps | OptionalNumberStepperProps;

function clamp(value: number, min: number, max?: number): number {
  let next = value;
  if (next < min) next = min;
  if (max !== undefined && next > max) next = max;
  return next;
}

export function NumberStepper(props: NumberStepperProps) {
  const { label, value, min, max, highlighted = false } = props;
  const isEmpty = value === null;

  const emit = (next: number | null) => {
    if (props.emptyLabel !== undefined) props.onChange(next);
    else if (next !== null) props.onChange(next);
  };

  const decrement = () => {
    if (value === null) return;
    if (props.emptyLabel !== undefined && value <= min) emit(null);
    else emit(clamp(value - 1, min, max));
  };
  const increment = () => emit(value === null ? min : clamp(value + 1, min, max));

  const handleInputChange = (raw: string) => {
    if (raw.trim() === "" && props.emptyLabel !== undefined) {
      emit(null);
      return;
    }
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return;
    emit(clamp(parsed, min, max));
  };

  return (
    <label className="block min-w-0">
      <span
        className={`stepper-label mb-1.5 block text-[0.92rem] ${
          highlighted ? "stepper-label--highlight" : ""
        }`.trim()}
      >
        {label}
      </span>
      <div
        className={`stepper-control flex overflow-hidden rounded-xl border border-[var(--line)] bg-white ${
          highlighted ? "stepper-control--highlight" : ""
        }`.trim()}
      >
        <button
          type="button"
          onClick={decrement}
          disabled={isEmpty || (props.emptyLabel === undefined && value <= min)}
          aria-label={`${label} 감소`}
          className="stepper-btn flex w-11 shrink-0 items-center justify-center border-r border-[var(--line)] text-lg font-semibold"
        >
          −
        </button>
        <input
          type="number"
          min={min}
          max={max}
          required={props.emptyLabel === undefined}
          value={value ?? ""}
          placeholder={props.emptyLabel}
          onChange={(e) => handleInputChange(e.target.value)}
          className="min-w-0 flex-1 border-0 bg-transparent px-2 py-2.5 text-center text-[0.92rem] [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          onClick={increment}
          disabled={max !== undefined && value !== null && value >= max}
          aria-label={`${label} 증가`}
          className="stepper-btn flex w-11 shrink-0 items-center justify-center border-l border-[var(--line)] text-lg font-semibold"
        >
          +
        </button>
      </div>
    </label>
  );
}
