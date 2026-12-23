const BASE = "flex w-full flex-col gap-1 rounded-xl p-4 text-left transition-colors";
const ON = "border-[1.5px] border-accent bg-accent-softer";
const OFF = "border border-border bg-surface";

/**
 * Plan tile. Without `onSelect` it is a read-only card (Usage page); with it,
 * a toggle button (admin "Change plan").
 */
export function PlanOption({
  label,
  current,
  selected,
  onSelect,
}: {
  label: string;
  /** The tenant's plan right now. */
  current: boolean;
  /** Picked in the form; defaults to `current` for read-only tiles. */
  selected?: boolean;
  onSelect?: () => void;
}) {
  const isOn = selected ?? current;
  const body = (
    <>
      <span className="font-display text-[17px] font-bold text-ink">{label}</span>
      <span
        className={`min-h-[19px] text-[13px] ${
          current ? "font-semibold text-accent" : "text-text-secondary"
        }`}
      >
        {current ? "Current plan" : isOn && onSelect ? "Selected" : ""}
      </span>
    </>
  );

  if (!onSelect) {
    return <div className={`${BASE} ${isOn ? ON : OFF}`}>{body}</div>;
  }
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onSelect}
      className={`${BASE} cursor-pointer ${isOn ? ON : `${OFF} hover:border-border-strong`}`}
    >
      {body}
    </button>
  );
}
