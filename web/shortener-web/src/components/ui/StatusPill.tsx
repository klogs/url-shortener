export type Tone = "success" | "warning" | "danger" | "neutral" | "accent";

const TONES: Record<Tone, { pill: string; dot: string }> = {
  success: { pill: "bg-success-bg text-success", dot: "bg-success" },
  warning: { pill: "bg-warning-bg text-warning", dot: "bg-warning" },
  danger: { pill: "bg-danger-bg text-danger", dot: "bg-danger" },
  neutral: { pill: "bg-track text-text-nav", dot: "bg-text-tertiary" },
  accent: { pill: "bg-accent-soft text-accent", dot: "bg-accent" },
};

/** 6px dot + label. The state is always spelled out, never colour-only. */
export function StatusPill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const t = TONES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold ${t.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
      {children}
    </span>
  );
}

/** Dot-less pill for counts, plan names and feature tags. */
export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold ${TONES[tone].pill} ${className}`}
    >
      {children}
    </span>
  );
}

const LINK_STATUS_TONE: Record<string, Tone> = {
  Active: "success",
  Expired: "warning",
  Blocked: "danger",
  Disabled: "neutral",
  Deleted: "neutral",
};

/** Pill for a short link's `status` as the API reports it. */
export function LinkStatusPill({ status }: { status: string }) {
  return <StatusPill tone={LINK_STATUS_TONE[status] ?? "neutral"}>{status}</StatusPill>;
}
