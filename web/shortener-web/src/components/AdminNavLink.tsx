"use client";

import Link from "next/link";
import { useIsAdmin } from "@/lib/useIsAdmin";

/** Sidebar "Admin" entry, rendered only for users who pass the API's Admin policy. */
export function AdminNavLink() {
  const isAdmin = useIsAdmin();
  if (!isAdmin) return null;

  return (
    <Link
      href="/app/admin"
      className="block rounded-lg px-3 py-2 text-sm font-medium text-muted
        hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
    >
      Admin
    </Link>
  );
}
