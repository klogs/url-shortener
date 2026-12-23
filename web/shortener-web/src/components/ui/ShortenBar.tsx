import { Icon, type IconName } from "@/components/ui/Icon";

type Size = "hero" | "card" | "compact";

const BAR: Record<Size, string> = {
  // Public page: the signature bar, always showing its accent edge and halo.
  hero:
    "flex-wrap gap-2.5 rounded-bar border-[1.5px] border-accent bg-surface py-2.5 pr-2.5 pl-[22px] shadow-bar",
  // In-panel cards (Overview "Create a link").
  card:
    "flex-wrap gap-2.5 rounded-[14px] border-[1.5px] border-accent bg-surface py-1.5 pr-1.5 pl-4 shadow-focus",
  // Top bar: quiet until focused.
  compact:
    "gap-2.5 rounded-xl border-[1.5px] border-border-strong bg-bg py-[5px] pr-[5px] pl-3.5 " +
    "focus-within:border-accent focus-within:shadow-focus",
};

const INPUT: Record<Size, string> = {
  hero: "flex-[1_1_240px] py-4 text-[17px]",
  card: "flex-[1_1_180px] py-3 text-sm",
  compact: "flex-1 py-[9px] text-sm",
};

const SUBMIT: Record<Size, string> = {
  hero: "h-14 grow gap-2.5 rounded-xl px-[26px] text-[17px] sm:grow-0",
  card: "h-11 grow gap-2 rounded-control px-[18px] text-[15px] sm:grow-0",
  compact: "h-10 gap-2 rounded-control-sm px-4 text-sm",
};

/**
 * The klo.gs signature control: icon, monospace URL field and an ink "Shorten →"
 * button inside one bordered bar. Controlled; the parent owns the request.
 */
export function ShortenBar({
  id,
  size,
  label = "Destination URL",
  showLabel = false,
  placeholder,
  value,
  onChange,
  onSubmit,
  loading = false,
  icon = "globe",
  className = "",
}: {
  id: string;
  size: Size;
  label?: string;
  /** Render the label above the bar instead of for screen readers only. */
  showLabel?: boolean;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  loading?: boolean;
  icon?: IconName;
  className?: string;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className={`flex min-w-0 flex-col gap-2.5 text-left ${className}`}
    >
      <label
        htmlFor={id}
        className={
          showLabel
            ? "pl-1 text-xs font-semibold uppercase tracking-[0.08em] text-text-secondary"
            : "sr-only"
        }
      >
        {label}
      </label>
      <div className={`flex items-center transition-[border-color,box-shadow] ${BAR[size]}`}>
        <Icon name={icon} size={size === "hero" ? 22 : 18} className="text-accent" />
        <input
          id={id}
          type="url"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={`min-w-0 border-0 bg-transparent font-mono text-ink outline-none ${INPUT[size]}`}
        />
        <button
          type="submit"
          disabled={loading}
          className={
            "inline-flex shrink-0 cursor-pointer items-center justify-center bg-primary font-semibold " +
            "text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 " +
            SUBMIT[size]
          }
        >
          {loading ? "Shortening…" : "Shorten"}
          <Icon name="arrowRight" size={size === "hero" ? 18 : 16} strokeWidth={size === "hero" ? 2.2 : 2} />
        </button>
      </div>
    </form>
  );
}
