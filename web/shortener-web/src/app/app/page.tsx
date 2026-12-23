"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  createPublicLink,
  getTenantStats,
  getTenantUsage,
  listLinks,
  type LinkSummary,
  type TenantStats,
  type TenantUsage,
} from "@/lib/api";
import { planName } from "@/lib/plans";
import {
  announceLinksChanged,
  sharedLinkHost,
  useLinksVersion,
  useTenantDomains,
} from "@/lib/shortLinks";
import { PageHeader } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, EmptyState, StatCard } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Form";
import { ProgressBar, quotaOf } from "@/components/ui/ProgressBar";
import { ShortenBar } from "@/components/ui/ShortenBar";
import { DestinationText, ShortLinkText } from "@/components/ui/ShortLink";

const RECENT_COUNT = 5;

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const token = session?.accessToken;
  const linksVersion = useLinksVersion();
  const domains = useTenantDomains();

  const [stats, setStats] = useState<TenantStats | null>(null);
  const [usage, setUsage] = useState<TenantUsage | null>(null);
  const [recent, setRecent] = useState<LinkSummary[] | null>(null);

  useEffect(() => {
    if (status !== "authenticated" || !token) return;
    getTenantStats(token).then(setStats).catch(() => null);
    getTenantUsage(token).then(setUsage).catch(() => null);
    listLinks(token, RECENT_COUNT)
      .then((data) => setRecent(data.items))
      .catch(() => null);
  }, [token, status, linksVersion]);

  const host = sharedLinkHost(domains);
  const count = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString());

  return (
    <>
      <PageHeader
        title="Overview"
        description="Manage your short links and view analytics."
        actions={
          <>
            <ButtonLink href="/app/links" variant="secondary" icon="link">
              View all links
            </ButtonLink>
            <ButtonLink href="/" icon="plus">
              Create a link
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        <StatCard
          label="Total links"
          value={count(stats?.totalLinks)}
          hint="All links in this tenant"
          icon="link"
        />
        <StatCard
          label="Active links"
          value={count(stats?.activeLinks)}
          hint="Currently redirecting"
          icon="check"
        />
        <StatCard
          label="Clicks today"
          value={count(stats?.clicksToday)}
          hint="Across all links"
          icon="chart"
        />
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-4">
        {usage && <LinkQuotaCard usage={usage} />}
        <CreateLinkCard token={token} />
      </div>

      <Card>
        <CardHeader
          title="Recent links"
          action={
            <Link
              href="/app/links"
              className="text-sm font-semibold text-accent no-underline hover:text-accent-hover"
            >
              View all →
            </Link>
          }
        />
        {recent && recent.length === 0 ? (
          <EmptyState icon="link" className="px-6 py-6">
            No links yet — paste a URL above to create your first one.
          </EmptyState>
        ) : (
          <DataTable caption="Most recently created links" minWidth={560}>
            <thead>
              <tr>
                <th scope="col" className="w-[22%]">Short link</th>
                <th scope="col" className="w-[46%]">Destination</th>
                <th scope="col" className="num w-[12%]">Clicks</th>
                <th scope="col" className="w-[20%]">Created</th>
              </tr>
            </thead>
            <tbody>
              {(recent ?? []).map((link) => (
                <tr key={link.id}>
                  <th scope="row">
                    <Link href={`/app/links/${link.id}`} className="text-ink no-underline hover:text-accent">
                      <ShortLinkText host={host} code={link.shortCode} className="text-sm" />
                    </Link>
                  </th>
                  <td className="max-w-0">
                    <DestinationText url={link.destinationUrl} title={link.title} />
                  </td>
                  <td className="num font-semibold">{link.clickCountSnapshot.toLocaleString()}</td>
                  <td className="whitespace-nowrap text-text-secondary">
                    {new Date(link.createdAtUtc).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Card>
    </>
  );
}

function LinkQuotaCard({ usage }: { usage: TenantUsage }) {
  const { limits, linkCount, plan } = usage;
  const quota = quotaOf(linkCount, limits.maxLinks);

  return (
    <Card padded className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <CardTitle>Link quota</CardTitle>
        <Link
          href="/app/usage"
          className="text-sm font-semibold text-accent no-underline hover:text-accent-hover"
        >
          View full usage →
        </Link>
      </div>

      <div className="flex items-baseline gap-2">
        <span className="font-display text-[28px] font-extrabold">{linkCount.toLocaleString()}</span>
        <span className="text-[15px] text-text-secondary">
          {quota.unlimited
            ? "short links used"
            : `of ${limits.maxLinks.toLocaleString()} short links used`}
        </span>
      </div>

      {!quota.unlimited && (
        <ProgressBar
          label="Short links used"
          value={quota.percent}
          tone={quota.atLimit ? "warning" : "accent"}
        />
      )}

      <span className="text-[13px] text-text-secondary">
        {planName(plan)} plan ·{" "}
        {quota.unlimited
          ? "unlimited links"
          : `${quota.remaining!.toLocaleString()} ${quota.remaining === 1 ? "link" : "links"} left`}
      </span>

      {quota.atLimit && (
        <Notice tone="warning">Quota reached — upgrade your plan to create more links.</Notice>
      )}
    </Card>
  );
}

function CreateLinkCard({ token }: { token: string | undefined }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  async function handleCreate() {
    if (!token || !url.trim()) return;
    setLoading(true);
    setError(null);
    setCreatedId(null);
    try {
      const result = await createPublicLink(url.trim(), undefined, token);
      setCreatedId(result.id);
      setUrl("");
      // Refreshes the stats, quota and "Recent links" above, plus the top bar badge.
      announceLinksChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card padded className="flex flex-col gap-3.5">
      <CardTitle>Create a link</CardTitle>
      <ShortenBar
        id="overview-shorten"
        size="card"
        placeholder="https://example.com/long-link"
        value={url}
        onChange={setUrl}
        onSubmit={handleCreate}
        loading={loading}
      />
      {error && <Notice tone="danger">{error}</Notice>}
      {createdId && (
        <Notice tone="success">
          Link created.{" "}
          <Link href={`/app/links/${createdId}`} className="font-semibold text-success underline">
            Open it
          </Link>{" "}
          to set expiry, title, A/B variants and geo routes.
        </Notice>
      )}
      <span className="text-[13px] text-text-secondary">
        Expiry, title, A/B variants and geo routes can be set on the link page.
      </span>
    </Card>
  );
}
