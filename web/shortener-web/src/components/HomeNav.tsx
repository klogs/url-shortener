"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { Brand } from "@/components/Brand";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ButtonLink } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";

/** Public header: brand on the left; theme toggle and sign-in / account menu on the right. */
export function HomeNav() {
  const { data: session, status } = useSession();

  return (
    <header className="flex w-full max-w-[1160px] items-center justify-between gap-4 px-4 py-5 sm:px-6 sm:py-7">
      <Brand size="lg" />

      <nav aria-label="Account" className="flex items-center gap-2.5">
        <ThemeToggle className="h-11! w-11! rounded-control!" />
        {status === "loading" ? (
          <span className="h-11 w-24 animate-pulse rounded-control bg-track" />
        ) : session?.user ? (
          <AccountMenu
            name={session.user.name ?? session.user.email ?? "Account"}
            image={session.user.image}
          />
        ) : (
          <>
            <ButtonLink href="/app" variant="secondary" className="px-5!">
              Sign in
            </ButtonLink>
            <ButtonLink href="/app" className="max-sm:hidden">
              Get started
            </ButtonLink>
          </>
        )}
      </nav>
    </header>
  );
}

function AccountMenu({ name, image }: { name: string; image?: string | null }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 cursor-pointer items-center gap-2 rounded-control border border-border-strong bg-surface pr-3 pl-2 text-[15px] font-semibold text-ink transition-colors hover:bg-surface-muted"
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="h-7 w-7 rounded-full object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-primary font-display text-xs font-bold text-on-primary"
          >
            {name[0]?.toUpperCase()}
          </span>
        )}
        <span className="max-w-[120px] truncate">{name}</span>
        <Icon name="chevronDown" size={16} className="text-text-secondary" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-52 rounded-xl border border-border bg-surface p-1.5 text-left shadow-popover"
        >
          <MenuLink href="/app" icon="grid" onSelect={() => setOpen(false)}>
            Dashboard
          </MenuLink>
          <MenuLink href="/app/links" icon="link" onSelect={() => setOpen(false)}>
            My links
          </MenuLink>
          <div className="my-1.5 h-px bg-border-subtle" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void signOut({ redirectTo: "/" });
            }}
            className={MENU_ITEM}
          >
            <Icon name="signOut" size={16} className="text-text-secondary" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

const MENU_ITEM =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-control-sm px-3 py-2.5 text-sm font-medium " +
  "text-text-nav no-underline transition-colors hover:bg-track hover:text-ink";

function MenuLink({
  href,
  icon,
  onSelect,
  children,
}: {
  href: string;
  icon: IconName;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} role="menuitem" onClick={onSelect} className={MENU_ITEM}>
      <Icon name={icon} size={16} className="text-text-secondary" />
      {children}
    </Link>
  );
}
