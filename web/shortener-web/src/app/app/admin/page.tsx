"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  getSystemStats,
  listAllTenants,
  type SystemStats,
  type TenantSummary,
} from "@/lib/api";
import { planName } from "@/lib/plans";
import { rememberTenants } from "@/lib/tenants";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, StatCard } from "@/components/ui/Card";
import { ActionsHeader, DataTable, EmptyRow } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Form";
import { Icon } from "@/components/ui/Icon";
import { Badge, StatusPill } from "@/components/ui/StatusPill";

const PAGE_SIZE = 25;

/** System stats and the tenant list on one screen (formerly /app/admin + /app/admin/tenants). */
export default function AdminPage() {
  const { data: session, status } = useSession();
  const token = session?.accessToken;

  const [stats, setStats] = useState<SystemStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [tenantsError, setTenantsError] = useState<string | null>(null);

  const loadTenants = (accessToken: string, after?: string) =>
    listAllTenants(accessToken, PAGE_SIZE, after)
      .then((res) => {
        rememberTenants(res.items);
        setTenants((prev) => (after ? [...prev, ...res.items] : res.items));
        setHasMore(res.hasMore);
        if (res.items.length > 0) {
          setCursor(res.items[res.items.length - 1].id);
        }
      })
      .catch((err: unknown) =>
        setTenantsError((err as { message?: string }).message ?? "Failed to load tenants.")
      )
      .finally(() => setLoading(false));

  useEffect(() => {
    if (status === "loading" || !token) return;

    getSystemStats(token)
      .then(setStats)
      .catch((err: unknown) =>
        setStatsError((err as { message?: string }).message ?? "Failed to load stats.")
      );
    void loadTenants(token);
  }, [token, status]);

  const count = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString());

  return (
    <>
      <PageHeader
        title="Admin"
        description="System-wide overview. Only visible to admins."
        actions={
          <span className="inline-flex items-center gap-2 rounded-full bg-warning-bg px-3 py-2 text-[13px] font-semibold text-warning">
            <Icon name="shield" size={14} />
            Admin only
          </span>
        }
      />

      {statsError && <Notice tone="danger">{statsError}</Notice>}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        <StatCard
          label="Total tenants"
          value={count(stats?.totalTenants)}
          hint="Registered tenants"
          icon="users"
        />
        <StatCard
          label="Total links"
          value={count(stats?.totalLinks)}
          hint="Across all tenants"
          icon="link"
        />
      </div>

      <Card>
        <CardHeader title="Tenants" subtitle="All registered tenants and their current plan." />

        {tenantsError && (
          <div className="px-6 pt-5">
            <Notice tone="danger">{tenantsError}</Notice>
          </div>
        )}

        <DataTable caption="Tenants" minWidth={680}>
          <thead>
            <tr>
              <th scope="col" className="w-[40%]">Name</th>
              <th scope="col" className="w-[15%]">Plan</th>
              <th scope="col" className="w-[15%]">Status</th>
              <th scope="col" className="w-[15%]">Created</th>
              <ActionsHeader />
            </tr>
          </thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.id}>
                <th scope="row">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-[13px] font-bold text-accent"
                    >
                      {t.name[0]?.toUpperCase() ?? "?"}
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-sm font-semibold">{t.name}</span>
                      <span className="font-mono text-xs font-normal text-text-tertiary" title={t.id}>
                        {t.id.slice(0, 8)}…
                      </span>
                    </div>
                  </div>
                </th>
                <td>
                  <Badge>{planName(t.plan)}</Badge>
                </td>
                <td>
                  {t.isActive ? (
                    <StatusPill tone="success">Active</StatusPill>
                  ) : (
                    <StatusPill tone="neutral">Inactive</StatusPill>
                  )}
                </td>
                <td className="whitespace-nowrap text-text-secondary">
                  {new Date(t.createdAtUtc).toLocaleDateString()}
                </td>
                <td className="num">
                  <Link
                    href={`/app/admin/tenants/${t.id}`}
                    aria-label={`Manage ${t.name}`}
                    className="whitespace-nowrap text-sm font-semibold text-accent no-underline hover:text-accent-hover"
                  >
                    Manage →
                  </Link>
                </td>
              </tr>
            ))}
            {tenants.length === 0 && (
              <EmptyRow colSpan={5}>{loading ? "Loading…" : "No tenants found."}</EmptyRow>
            )}
          </tbody>
        </DataTable>

        {hasMore && (
          <div className="flex justify-end border-t border-border-subtle px-5 py-3.5">
            <Button
              variant="secondary"
              size="sm"
              disabled={loading}
              onClick={() => {
                if (!token) return;
                setLoading(true);
                void loadTenants(token, cursor);
              }}
            >
              {loading ? "Loading…" : "Load more"}
            </Button>
          </div>
        )}
      </Card>
    </>
  );
}
