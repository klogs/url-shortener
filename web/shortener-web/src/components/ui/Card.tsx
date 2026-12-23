import { Icon, type IconName } from "@/components/ui/Icon";

/**
 * White surface with a hairline border and no shadow.
 * `padded` cards carry their own 24px padding; unpadded ones are meant to hold
 * a <CardHeader> and/or a <DataTable> flush to the edges.
 */
export function Card({
  as: Tag = "section",
  padded = false,
  className = "",
  children,
  ...rest
}: {
  as?: "section" | "div";
  padded?: boolean;
  className?: string;
  children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "className" | "children">) {
  return (
    <Tag
      className={`rounded-card border border-border bg-surface ${
        padded ? "p-6" : "overflow-hidden"
      } ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Title row of an unpadded card: h2, optional subtitle, optional right-side slot. */
export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-6 py-5">
      <div className="flex min-w-0 flex-col gap-1">
        <CardTitle>{title}</CardTitle>
        {subtitle && <span className="text-sm text-text-secondary">{subtitle}</span>}
      </div>
      {action}
    </div>
  );
}

export function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="m-0 font-display text-lg font-bold tracking-[-0.01em] text-ink">{children}</h2>
  );
}

/** Big-number tile: uppercase label, icon chip, 40px value, one line of context. */
export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: IconName;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-surface px-6 py-[22px]">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {label}
        </span>
        <span className="flex h-9 w-9 items-center justify-center rounded-control bg-accent-soft text-accent">
          <Icon name={icon} />
        </span>
      </div>
      <span className="font-display text-[40px] font-extrabold leading-none tracking-[-0.03em]">
        {value}
      </span>
      {hint && <span className="text-[13px] text-text-secondary">{hint}</span>}
    </div>
  );
}

/** Quiet inline placeholder for a card or table that has nothing to show yet. */
export function EmptyState({
  icon,
  children,
  action,
  className = "",
}: {
  icon?: IconName;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-center gap-3 text-sm text-text-secondary ${className}`}>
      {icon && <Icon name={icon} />}
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  );
}

/** Centered full-area status line ("Loading…", fatal load errors). */
export function PageStatus({
  tone = "muted",
  children,
}: {
  tone?: "muted" | "danger";
  children: React.ReactNode;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`flex items-center justify-center py-24 text-sm ${
        tone === "danger" ? "text-danger" : "text-text-secondary"
      }`}
    >
      {children}
    </div>
  );
}
