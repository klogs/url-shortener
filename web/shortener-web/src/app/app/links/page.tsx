"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { listLinks, type LinkSummary } from "@/lib/api";
import {
  sharedLinkHost,
  shortUrl,
  useCopy,
  useLinksVersion,
  useTenantDomains,
} from "@/lib/shortLinks";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, ButtonLink, IconButton } from "@/components/ui/Button";
import { Card, EmptyState, PageStatus } from "@/components/ui/Card";
import { ActionsHeader, DataTable, EmptyRow } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Form";
import { Icon } from "@/components/ui/Icon";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { DestinationText, ShortLinkText } from "@/components/ui/ShortLink";
import { Badge, LinkStatusPill } from "@/components/ui/StatusPill";

type StatusFilter = "all" | "Active" | "Expired";

export default function LinksPage() {
  const { data: session, status } = useSession();
  const token = session?.accessToken;
  const linksVersion = useLinksVersion();
  const domains = useTenantDomains();
  const { copied, copy } = useCopy();

  const [links, setLinks] = useState<LinkSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search and status filter run in the browser, over the links loaded so far.
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");

  useEffect(() => {
    if (status === "loading" || !token) return;

    listLinks(token)
      .then((data) => {
        setLinks(data.items);
        setNextCursor(data.nextCursor);
        setError(null);
      })
      .catch((err: unknown) =>
        setError((err as { message?: string }).message ?? "Failed to load links.")
      )
      .finally(() => setLoading(false));
  }, [token, status, linksVersion]);

  async function handleLoadMore() {
    if (!token || !nextCursor) return;
    setLoadingMore(true);
    try {
      const data = await listLinks(token, 20, nextCursor);
      setLinks((prev) => [...prev, ...data.items]);
      setNextCursor(data.nextCursor);
    } catch (err: unknown) {
      setError((err as { message?: string }).message ?? "Failed to load links.");
    } finally {
      setLoadingMore(false);
    }
  }

  const header = (
    <PageHeader
      title="Links"
      description="Every short link in this tenant, with status and clicks."
      actions={
        <ButtonLink href="/" icon="plus">
          New link
        </ButtonLink>
      }
    />
  );

  if (loading || status === "loading") {
    return (
      <>
        {header}
        <PageStatus>Loading…</PageStatus>
      </>
    );
  }

  if (error && links.length === 0) {
    return (
      <>
        {header}
        <Notice tone="danger">{error}</Notice>
      </>
    );
  }

  const host = sharedLinkHost(domains);
  const needle = query.trim().toLowerCase();
  const matchesQuery = (link: LinkSummary) =>
    needle === "" ||
    link.shortCode.toLowerCase().includes(needle) ||
    link.destinationUrl.toLowerCase().includes(needle) ||
    (link.title ?? "").toLowerCase().includes(needle);

  const countOf = (value: StatusFilter) =>
    value === "all" ? links.length : links.filter((l) => l.status === value).length;
  const visible = links.filter(
    (link) => (filter === "all" || link.status === filter) && matchesQuery(link)
  );

  return (
    <>
      {header}

      {error && <Notice tone="danger">{error}</Notice>}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-[1_1_320px] items-center gap-2.5 rounded-control border border-border-strong bg-surface px-3.5 transition-[border-color,box-shadow] focus-within:border-accent focus-within:shadow-focus">
          <Icon name="search" className="text-text-secondary" />
          <label htmlFor="link-search" className="sr-only">
            Search links
          </label>
          <input
            id="link-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by code or destination"
            className="min-w-0 flex-1 border-0 bg-transparent py-3 text-[15px] text-ink outline-none"
          />
        </div>
        <SegmentedControl<StatusFilter>
          label="Status filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `All · ${countOf("all")}` },
            { value: "Active", label: `Active · ${countOf("Active")}` },
            { value: "Expired", label: `Expired · ${countOf("Expired")}` },
          ]}
        />
      </div>

      <Card>
        {links.length === 0 ? (
          <EmptyState
            icon="link"
            className="px-6 py-10"
            action={
              <Link href="/" className="font-semibold text-accent no-underline hover:text-accent-hover">
                Create your first link →
              </Link>
            }
          >
            No links yet.
          </EmptyState>
        ) : (
          <DataTable caption="Short links" minWidth={860}>
            <thead>
              <tr>
                <th scope="col" className="w-[19%]">Short link</th>
                <th scope="col" className="w-[31%]">Destination</th>
                <th scope="col" className="w-[11%]">Status</th>
                <th scope="col" className="w-[12%]">Features</th>
                <th scope="col" className="num w-[8%]">Clicks</th>
                <th scope="col" className="w-[11%]">Created</th>
                <ActionsHeader />
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <EmptyRow colSpan={7}>No links match your search or filter.</EmptyRow>
              )}
              {visible.map((link) => (
                <tr key={link.id}>
                  <th scope="row">
                    <div className="flex items-center gap-2">
                      <ShortLinkText host={host} code={link.shortCode} className="text-sm" />
                      {/* Offered only when the host is certain (see sharedLinkHost). */}
                      {host && (
                        <IconButton
                          icon={copied === link.id ? "check" : "copy"}
                          iconSize={14}
                          size={28}
                          label={
                            copied === link.id ? "Copied" : `Copy ${host}/${link.shortCode}`
                          }
                          onClick={() => copy(shortUrl(host, link.shortCode), link.id)}
                        />
                      )}
                    </div>
                  </th>
                  <td className="max-w-0">
                    <DestinationText url={link.destinationUrl} title={link.title} />
                  </td>
                  <td>
                    <LinkStatusPill status={link.status} />
                  </td>
                  <td>
                    {link.isAbTest || link.hasGeoRoutes ? (
                      <div className="flex gap-1.5">
                        {link.isAbTest && <Badge tone="accent">A/B</Badge>}
                        {link.hasGeoRoutes && <Badge tone="accent">Geo</Badge>}
                      </div>
                    ) : (
                      <span className="text-[13px] text-text-tertiary">—</span>
                    )}
                  </td>
                  <td className="num font-semibold">{link.clickCountSnapshot.toLocaleString()}</td>
                  <td className="whitespace-nowrap text-text-secondary">
                    {new Date(link.createdAtUtc).toLocaleDateString()}
                  </td>
                  <td className="num">
                    <Link
                      href={`/app/links/${link.id}`}
                      className="whitespace-nowrap text-sm font-semibold text-accent no-underline hover:text-accent-hover"
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}

        {links.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-5 py-3.5 text-sm text-text-secondary">
            <span>
              Showing {visible.length.toLocaleString()} of {links.length.toLocaleString()}
              {nextCursor ? " loaded" : ""} {links.length === 1 ? "link" : "links"}
            </span>
            {nextCursor && (
              <Button variant="secondary" size="sm" onClick={handleLoadMore} disabled={loadingMore}>
                {loadingMore ? "Loading…" : "Load more"}
              </Button>
            )}
          </div>
        )}
      </Card>
    </>
  );
}
