"use client";

import { useIsAdmin } from "@/lib/useIsAdmin";
import { BackLink, PageHeader } from "@/components/ui/PageHeader";
import { PageStatus } from "@/components/ui/Card";

/** Keeps non-admins (e.g. Google / GitHub sign-ins) out of every /app/admin page. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const isAdmin = useIsAdmin();

  if (isAdmin === null) {
    return <PageStatus>Loading…</PageStatus>;
  }

  if (!isAdmin) {
    return (
      <>
        <PageHeader
          title="Not authorized"
          description="You don't have access to the admin area."
        />
        <BackLink href="/app">Back to dashboard</BackLink>
      </>
    );
  }

  return <>{children}</>;
}
