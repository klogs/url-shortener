"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { getTenantUsage, type TenantUsage } from "@/lib/api";
import { PLANS, planName } from "@/lib/plans";
import { useLinksVersion } from "@/lib/shortLinks";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardTitle, PageStatus } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Form";
import { Icon } from "@/components/ui/Icon";
import { PlanOption } from "@/components/ui/PlanOption";
import { ProgressBar, quotaOf } from "@/components/ui/ProgressBar";

export default function UsagePage() {
  const { data: session, status } = useSession();
  const token = session?.accessToken;
  const linksVersion = useLinksVersion();
  const [usage, setUsage] = useState<TenantUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "loading" || !token) return;

    getTenantUsage(token)
      .then(setUsage)
      .catch((err: unknown) =>
        setError((err as { message?: string }).message ?? "Failed to load usage.")
      )
      .finally(() => setLoading(false));
  }, [token, status, linksVersion]);

  const header = (
    <PageHeader title="Plan & usage" description="Current quota consumption for your tenant." />
  );

  if (loading || status === "loading") {
    return (
      <>
        {header}
        <PageStatus>Loading…</PageStatus>
      </>
    );
  }

  if (error || !usage) {
    return (
      <>
        {header}
        <Notice tone="danger">{error ?? "Failed to load usage."}</Notice>
      </>
    );
  }

  const { limits } = usage;

  return (
    <>
      {header}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4">
        {/* Current plan */}
        <section className="flex flex-col gap-3.5 rounded-card bg-inverse p-7 text-on-inverse">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-on-ink-accent">
            Current plan
          </span>
          <span className="font-display text-[40px] font-extrabold tracking-[-0.03em]">
            {planName(usage.plan)}
          </span>
          <span className="text-[15px] leading-normal text-on-ink-muted">
            {describeLimits(limits.maxLinks, limits.maxCustomDomains, limits.analyticsDays)}
          </span>
        </section>

        {/* Quotas — each one carries its own "reached" warning. */}
        <Card padded className="flex flex-col gap-[22px] p-7!">
          <QuotaRow label="Short links" used={usage.linkCount} max={limits.maxLinks} />
          <QuotaRow label="Custom domains" used={usage.customDomainCount} max={limits.maxCustomDomains} />
          <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-[18px]">
            <span className="text-[15px] font-semibold">Analytics retention</span>
            <span className="rounded-full bg-accent-soft px-3 py-[5px] text-sm font-semibold text-accent">
              {limits.analyticsDays} days
            </span>
          </div>
        </Card>
      </div>

      <Card padded className="flex flex-col gap-4">
        <CardTitle>Available plans</CardTitle>
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3">
          {PLANS.map((plan) => (
            <li key={plan.value}>
              <PlanOption label={plan.label} current={plan.value === usage.plan} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

/** One sentence built only from the limits the API returned for this tenant. */
function describeLimits(maxLinks: number, maxDomains: number, analyticsDays: number): string {
  const links = maxLinks === -1 ? "Unlimited short links" : `Up to ${maxLinks.toLocaleString()} short links`;
  const domains =
    maxDomains === -1
      ? "unlimited custom domains"
      : maxDomains === 0
        ? "no custom domains"
        : `${maxDomains.toLocaleString()} custom ${maxDomains === 1 ? "domain" : "domains"}`;
  return `${links}, ${domains} and ${analyticsDays} days of analytics.`;
}

function QuotaRow({ label, used, max }: { label: string; used: number; max: number }) {
  const quota = quotaOf(used, max);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-semibold">{label}</span>
        <span className="font-display text-xl font-extrabold tabular-nums">
          {used.toLocaleString()}{" "}
          <span className="font-sans text-sm font-medium text-text-secondary">
            / {quota.unlimited ? "unlimited" : max.toLocaleString()}
          </span>
        </span>
      </div>

      {!quota.unlimited && (
        <ProgressBar
          label={`${label} used`}
          value={quota.percent}
          tone={quota.atLimit ? "warning" : "accent"}
        />
      )}

      {quota.atLimit && (
        <span
          role="status"
          className="inline-flex items-center gap-2 rounded-control-sm bg-warning-bg px-3 py-2 text-[13px] font-medium text-warning"
        >
          <Icon name="warning" size={15} />
          Quota reached — upgrade your plan to add more.
        </span>
      )}
    </div>
  );
}
