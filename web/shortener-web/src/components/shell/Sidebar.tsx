"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { Brand } from "@/components/Brand";
import { ThemeSwitch } from "@/components/ThemeToggle";
import { Icon, type IconName } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/Button";
import { useIsAdmin } from "@/lib/useIsAdmin";

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Match the path exactly instead of by prefix. */
  exact?: boolean;
}

const DASHBOARD: NavItem[] = [
  { href: "/app", label: "Overview", icon: "grid", exact: true },
  { href: "/app/links", label: "Links", icon: "link" },
  { href: "/app/domains", label: "Domains", icon: "globe" },
  { href: "/app/api-keys", label: "API keys", icon: "key" },
  { href: "/app/usage", label: "Usage", icon: "chart" },
];

const ADMINISTRATION: NavItem[] = [{ href: "/app/admin", label: "Admin", icon: "shield" }];

/**
 * Sidebar contents — rendered both in the fixed desktop column and in the
 * mobile drawer. `onNavigate` lets the drawer close itself after a click.
 */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const isAdmin = useIsAdmin();

  return (
    <>
      <Brand className="px-2" />

      <NavGroup label="Dashboard" items={DASHBOARD} onNavigate={onNavigate} />
      {/* Rendered only for users who pass the API's Admin policy. */}
      {isAdmin && <NavGroup label="Administration" items={ADMINISTRATION} onNavigate={onNavigate} />}

      <div className="mt-auto flex flex-col gap-3.5">
        <ThemeSwitch />
        <UserCard isAdmin={isAdmin === true} />
        <Link
          href="/"
          className="flex items-center gap-2 px-3 text-sm font-medium text-text-secondary no-underline hover:text-ink"
        >
          <Icon name="home" size={16} />
          Back to klo.gs
        </Link>
      </div>
    </>
  );
}

function NavGroup({
  label,
  items,
  onNavigate,
}: {
  label: string;
  items: NavItem[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label={label} className="flex flex-col gap-1">
      <span className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-text-tertiary">
        {label}
      </span>
      {items.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-control px-3 py-2.5 text-[15px] no-underline transition-colors ${
              active
                ? "bg-accent-soft font-semibold text-accent"
                : "font-medium text-text-nav hover:bg-track hover:text-ink"
            }`}
          >
            <Icon name={item.icon} className={active ? "text-accent" : "text-text-secondary"} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function UserCard({ isAdmin }: { isAdmin: boolean }) {
  const { data: session } = useSession();
  const user = session?.user;
  if (!user) return null;

  const name = user.name ?? user.email ?? "Account";
  // Second line: the role when we know it, otherwise the e-mail (if not already the name).
  const detail = isAdmin ? "Admin" : user.email && user.email !== name ? user.email : null;

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border p-3">
      {user.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.image} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-display text-sm font-bold text-on-primary"
        >
          {name[0]?.toUpperCase()}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold">{name}</span>
        {detail && <span className="truncate text-xs text-text-secondary">{detail}</span>}
      </div>
      <IconButton icon="signOut" label="Sign out" onClick={() => signOut({ redirectTo: "/" })} />
    </div>
  );
}
