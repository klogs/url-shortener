/** 10px rounded meter. `tone="warning"` marks an exhausted quota. */
export function ProgressBar({
  value,
  label,
  tone = "accent",
}: {
  /** 0–100. */
  value: number;
  /** Accessible name, e.g. "Short links used". */
  label: string;
  tone?: "accent" | "warning";
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="h-2.5 overflow-hidden rounded-full bg-track"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${
          tone === "warning" ? "bg-warning-bar" : "bg-accent"
        }`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export interface Quota {
  unlimited: boolean;
  /** 0–100; an exhausted quota is always 100, even when the limit is 0. */
  percent: number;
  atLimit: boolean;
  remaining: number | null;
}

/** Shared quota maths. A limit of -1 means "unlimited" (Enterprise). */
export function quotaOf(used: number, max: number): Quota {
  if (max === -1) {
    return { unlimited: true, percent: 0, atLimit: false, remaining: null };
  }
  const atLimit = used >= max;
  const percent = atLimit ? 100 : Math.round((used / max) * 100);
  return { unlimited: false, percent, atLimit, remaining: Math.max(0, max - used) };
}
