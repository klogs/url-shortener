"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "@/components/shell/Sidebar";
import { TopBar } from "@/components/shell/TopBar";
import { IconButton } from "@/components/ui/Button";

const SIDEBAR = "flex w-[264px] flex-col gap-7 overflow-y-auto bg-surface px-4 py-6";

/**
 * Panel frame: 264px sidebar + top bar + page content (max 1160px).
 * Below `lg` the sidebar becomes a drawer opened from the top bar.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="flex min-h-dvh bg-bg">
      <aside className={`${SIDEBAR} sticky top-0 hidden h-dvh shrink-0 border-r border-border lg:flex`}>
        <Sidebar />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <aside
            id="app-sidebar-drawer"
            aria-label="Menu"
            className={`${SIDEBAR} relative z-10 h-full max-w-[85vw] border-r border-border shadow-popover`}
          >
            <IconButton
              icon="x"
              label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="absolute top-5 right-3"
            />
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </aside>
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 cursor-default bg-ink/40 dark:bg-bg/70"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMenu={() => setMenuOpen(true)} menuOpen={menuOpen} />
        <main className="flex w-full max-w-[1160px] flex-col gap-6 px-4 pt-6 pb-14 sm:px-10 sm:pt-9">
          {children}
        </main>
      </div>
    </div>
  );
}
