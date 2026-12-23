import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

/** Page title, one-paragraph description and right-aligned actions. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="m-0 font-display text-[28px] font-extrabold tracking-[-0.03em] text-ink sm:text-[34px]">
          {title}
        </h1>
        {description && (
          <p className="m-0 max-w-[640px] text-base leading-normal text-text-secondary">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </div>
  );
}

/** "← Parent" link shown above detail pages. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-accent no-underline hover:text-accent-hover"
    >
      <Icon name="arrowLeft" size={16} />
      {children}
    </Link>
  );
}

/** Inline code chip used inside descriptions (header names, DNS record types). */
export function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded-md bg-track px-1.5 py-0.5 font-mono text-sm text-ink">{children}</code>
  );
}
