"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { use } from "react";
import Link from "next/link";
import {
  getAdminTenantUsage,
  changeTenantPlan,
  type TenantSummary,
  type TenantUsage,
} from "@/lib/api";
import { PLANS } from "@/lib/plans";
import { findTenant } from "@/lib/tenants";
import { BackLink } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle, PageStatus, StatCard } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Form";
import { Icon } from "@/components/ui/Icon";
import { PlanOption } from "@/components/ui/PlanOption";
import { StatusPill } from "@/components/ui/StatusPill";

export default function AdminTenantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: session, status } = useSession();
  const token = session?.accessToken;

  const [usage, setUsage] = useState<TenantUsage | null>(null);
  // Name and status come from the tenant list; the detail endpoint has usage only.
  const [tenant, setTenant] = useState<TenantSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<number>(0);

  useEffect(() => {
    if (status === "loading" || !token) return;

    getAdminTenantUsage(token, id)
      .then((u) => {
        setUsage(u);
        const current = PLANS.find((p) => p.value == u.plan);
        setSelectedPlan(current?.value ?? 0);
      })
      .catch((err: unknown) =>
        setError((err as { message?: string }).message ?? "Failed to load tenant.")
      )
      .finally(() => setLoading(false));

    findTenant(token, id)
      .then(setTenant)
      .catch(() => null);
  }, [id, token, status]);

  const handleSavePlan = async () => {
    if (!token) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      await changeTenantPlan(token, id, selectedPlan);
      setSaveSuccess(true);
      const updated = await getAdminTenantUsage(token, id);
      setUsage(updated);
    } catch (err: unknown) {
      setSaveError((err as { message?: string }).message ?? "Failed to save plan.");
    } finally {
      setSaving(false);
    }
  };

  const back = <BackLink href="/app/admin">Tenants</BackLink>;

  if (loading || status === "loading") {
    return (
      <>
        {back}
        <PageStatus>Loading…</PageStatus>
      </>
    );
  }

  if (error || !usage) {
    return (
      <>
        {back}
        <Notice tone="danger">{error ?? "Failed to load tenant."}</Notice>
      </>
    );
  }

  const name = tenant?.name ?? "Tenant";

  return (
    <>
      {back}

      <Card as="div" padded className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-primary font-display text-xl font-bold text-on-primary"
          >
            {name[0]?.toUpperCase()}
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="m-0 break-words font-display text-[22px] font-extrabold tracking-[-0.02em] sm:text-[28px]">
              {name}
            </h1>
            <span className="break-all font-mono text-[13px] text-text-secondary">
              Tenant ID · {id}
            </span>
          </div>
        </div>
        {tenant &&
          (tenant.isActive ? (
            <StatusPill tone="success">Active</StatusPill>
          ) : (
            <StatusPill tone="neutral">Inactive</StatusPill>
          ))}
      </Card>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <StatCard
          label="Links"
          value={usage.linkCount.toLocaleString()}
          hint="Short links created"
          icon="link"
        />
        <StatCard
          label="Custom domains"
          value={usage.customDomainCount.toLocaleString()}
          hint="Custom domains added"
          icon="globe"
        />
        <StatCard
          label="Analytics retention"
          value={`${usage.limits.analyticsDays}d`}
          hint="Click data kept"
          icon="clock"
        />
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(340px,100%),1fr))] items-start gap-4">
        <Card padded className="flex flex-col gap-[18px]">
          <div className="flex flex-col gap-1">
            <CardTitle>Change plan</CardTitle>
            <span className="text-sm text-text-secondary">
              Applies immediately to this tenant&apos;s quotas.
            </span>
          </div>

          <div role="group" aria-label="Plan" className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {PLANS.map((p) => (
              <PlanOption
                key={p.value}
                label={p.label}
                current={p.value === usage.plan}
                selected={p.value === selectedPlan}
                onSelect={() => {
                  setSelectedPlan(p.value);
                  setSaveSuccess(false);
                }}
              />
            ))}
          </div>

          {saveError && <Notice tone="danger">{saveError}</Notice>}
          {saveSuccess && <Notice tone="success">Plan updated.</Notice>}

          <Button className="self-start px-5!" onClick={handleSavePlan} disabled={saving}>
            {saving ? "Saving…" : "Save plan"}
          </Button>
        </Card>

        <Link
          href={`/app/admin/tenants/${id}/api-keys`}
          className="flex items-center gap-4 rounded-card border border-border bg-surface p-6 text-ink no-underline transition-colors hover:border-border-strong"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Icon name="key" size={20} />
          </span>
          <span className="flex flex-1 flex-col gap-1">
            <span className="font-display text-lg font-bold">API keys</span>
            <span className="text-sm leading-normal text-text-secondary">
              Manage keys, scopes, IP allowlists and request limits.
            </span>
          </span>
          <Icon name="arrowRight" size={20} className="text-accent" />
        </Link>
      </div>
    </>
  );
}
