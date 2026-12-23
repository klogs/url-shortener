import { Icon, type IconName } from "@/components/ui/Icon";

export interface SegmentOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: IconName;
}

/** Pill-in-track toggle group. Exactly one option is pressed at a time. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  stretch = false,
  size = "md",
  className = "",
}: {
  /** Accessible name of the group. */
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Give every segment an equal share of the width. */
  stretch?: boolean;
  size?: "md" | "sm";
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`${stretch ? "grid auto-cols-fr grid-flow-col" : "inline-flex"} gap-1 rounded-control bg-track p-1 ${className}`}
    >
      {options.map((option) => {
        const pressed = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(option.value)}
            className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] transition-colors ${
              size === "sm" ? "px-3 text-[13px]" : "px-3.5 text-sm"
            } ${
              pressed
                ? "bg-surface font-semibold text-ink shadow-segment"
                : "font-medium text-text-nav hover:text-ink"
            }`}
          >
            {option.icon && <Icon name={option.icon} size={15} />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
