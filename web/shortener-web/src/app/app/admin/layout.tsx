"use client";

import Link from "next/link";
import { useIsAdmin } from "@/lib/useIsAdmin";

/** Keeps non-admins (e.g. Google / GitHub sign-ins) out of every /app/admin page. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const isAdmin = useIsAdmin();

  if (isAdmin === null) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-zinc-400">Loading…</div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">Not authorized</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          You don&apos;t have access to the admin area.
        </p>
        <Link href="/app" className="text-sm font-medium hover:underline">
          ← Back to dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
