"use client";

import { useEffect, useRef, useState, use } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { useTheme } from "@/components/ThemeProvider";
import { BrowserIcon } from "@/components/BrowserIcon";
import { WorldMapChart, CountryList, useCountryNames } from "@/components/charts/WorldMapChart";
import { readChartTheme } from "@/lib/chartTheme";
import {
  announceLinksChanged,
  hostForDomain,
  shortUrl,
  useCopy,
  useTenantDomains,
} from "@/lib/shortLinks";
import {
  getLink,
  updateLink,
  deleteLink,
  listVariants,
  createVariant,
  deleteVariant,
  listGeoRoutes,
  createGeoRoute,
  deleteGeoRoute,
  getLinkAnalytics,
  type LinkDetail,
  type VariantDto,
  type GeoRouteDto,
  type LinkAnalytics,
} from "@/lib/api";
import { BackLink, PageHeader } from "@/components/ui/PageHeader";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader, EmptyState, PageStatus } from "@/components/ui/Card";
import { Field, Input, MonoInput, Notice } from "@/components/ui/Form";
import { Icon } from "@/components/ui/Icon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ShortLinkText } from "@/components/ui/ShortLink";
import { Badge, LinkStatusPill } from "@/components/ui/StatusPill";

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

const BASE = process.env.BACKEND_API_URL ?? "";

/** Two cards per row on wide screens, one below ~740px of content width. */
const PAIR = "grid grid-cols-[repeat(auto-fit,minmax(min(340px,100%),1fr))] items-start gap-4";

interface PageParams {
  id: string;
}

// datetime-local works in local time without a zone; convert from ISO (UTC).
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function LinkDetailPage({ params }: { params: Promise<PageParams> }) {
  const { id } = use(params);
  const { data: session, status } = useSession();
  const router = useRouter();
  const domains = useTenantDomains();
  const { copied, copy } = useCopy();

  const [link, setLink] = useState<LinkDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Edit form state
  const [editing, setEditing] = useState(false);
  const [destUrl, setDestUrl] = useState("");
  const [title, setTitle] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Delete state
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // QR state
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);

  // Variants state
  const [variants, setVariants] = useState<VariantDto[]>([]);
  const [newVariantLabel, setNewVariantLabel] = useState("");
  const [newVariantUrl, setNewVariantUrl] = useState("");
  const [newVariantWeight, setNewVariantWeight] = useState(1);
  const [variantError, setVariantError] = useState<string | null>(null);

  // Geo routes state
  const [geoRoutes, setGeoRoutes] = useState<GeoRouteDto[]>([]);
  const [newGeoCode, setNewGeoCode] = useState("");
  const [newGeoUrl, setNewGeoUrl] = useState("");
  const [geoError, setGeoError] = useState<string | null>(null);

  // Analytics state
  const [analytics, setAnalytics] = useState<LinkAnalytics | null>(null);

  const token = session?.accessToken;

  useEffect(() => {
    if (status === "loading" || !token) return;

    Promise.all([
      getLink(token, id),
      listVariants(token, id).catch(() => [] as VariantDto[]),
      listGeoRoutes(token, id).catch(() => [] as GeoRouteDto[]),
      getLinkAnalytics(token, id, 30).catch(() => null),
    ])
      .then(([linkData, variantData, geoData, analyticsData]) => {
        if (!linkData) {
          setNotFound(true);
        } else {
          setLink(linkData);
          setDestUrl(linkData.destinationUrl);
          setTitle(linkData.title ?? "");
          setExpiresAt(toLocalInput(linkData.expiresAt));
          setVariants(variantData);
          setGeoRoutes(geoData);
          setAnalytics(analyticsData);
        }
      })
      .finally(() => setLoading(false));
  }, [id, token, status]);

  // Load QR code on demand
  async function loadQr() {
    if (!token || qrUrl) return;
    setQrLoading(true);
    try {
      const res = await fetch(`${BASE}/api/v1/links/${id}/qr?format=svg&size=8`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const blob = await res.blob();
        setQrUrl(URL.createObjectURL(blob));
      }
    } finally {
      setQrLoading(false);
    }
  }

  async function handleSave() {
    if (!token || !link) return;
    setSaving(true);
    setSaveError(null);
    try {
      const expiresIso = expiresAt ? new Date(expiresAt).toISOString() : null;
      await updateLink(token, id, {
        destinationUrl: destUrl,
        title: title || undefined,
        expiresAt: expiresIso,
        redirectType: link.redirectType,
      });
      setLink({ ...link, destinationUrl: destUrl, title: title || null, expiresAt: expiresIso });
      setEditing(false);
    } catch (err: unknown) {
      setSaveError((err as { message?: string }).message ?? "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  function cancelEdit() {
    if (link) {
      setDestUrl(link.destinationUrl);
      setTitle(link.title ?? "");
      setExpiresAt(toLocalInput(link.expiresAt));
    }
    setEditing(false);
    setSaveError(null);
  }

  async function handleDelete() {
    if (!token) return;
    setDeleting(true);
    try {
      await deleteLink(token, id);
      // Lets the top bar's plan badge pick up the freed quota.
      announceLinksChanged();
      router.push("/app/links");
    } catch {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  async function handleAddVariant() {
    if (!token || !newVariantLabel || !newVariantUrl) return;
    setVariantError(null);
    try {
      const v = await createVariant(token, id, {
        label: newVariantLabel,
        destinationUrl: newVariantUrl,
        weight: newVariantWeight,
      });
      setVariants([...variants, v]);
      setNewVariantLabel("");
      setNewVariantUrl("");
      setNewVariantWeight(1);
    } catch (err: unknown) {
      setVariantError((err as { message?: string }).message ?? "Failed to add variant.");
    }
  }

  async function handleDeleteVariant(variantId: string) {
    if (!token) return;
    await deleteVariant(token, id, variantId).catch(() => null);
    setVariants(variants.filter((v) => v.id !== variantId));
  }

  async function handleAddGeoRoute() {
    if (!token || newGeoCode.length !== 2 || !newGeoUrl) return;
    setGeoError(null);
    try {
      const r = await createGeoRoute(token, id, {
        countryCode: newGeoCode.toUpperCase(),
        destinationUrl: newGeoUrl,
      });
      setGeoRoutes([...geoRoutes, r]);
      setNewGeoCode("");
      setNewGeoUrl("");
    } catch (err: unknown) {
      setGeoError((err as { message?: string }).message ?? "Failed to add geo route.");
    }
  }

  async function handleDeleteGeoRoute(routeId: string) {
    if (!token) return;
    await deleteGeoRoute(token, id, routeId).catch(() => null);
    setGeoRoutes(geoRoutes.filter((r) => r.id !== routeId));
  }

  if (loading || status === "loading") {
    return <PageStatus>Loading…</PageStatus>;
  }

  if (notFound || !link) {
    return (
      <>
        <BackLink href="/app/links">Links</BackLink>
        <PageHeader title="Link not found" description="It may have been deleted." />
      </>
    );
  }

  const host = hostForDomain(domains, link.domainId);

  return (
    <>
      <BackLink href="/app/links">Links</BackLink>

      {/* Header card */}
      <Card as="div" padded className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="m-0 min-w-0 break-all text-[22px] tracking-[-0.02em] sm:text-[30px]">
              <ShortLinkText host={host} code={link.shortCode} />
            </h1>
            <LinkStatusPill status={link.status} />
            {link.isAbTest && <Badge tone="accent">A/B</Badge>}
            {link.hasGeoRoutes && <Badge tone="accent">Geo</Badge>}
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="chart" size={15} />
              {link.clickCountSnapshot.toLocaleString()}{" "}
              {link.clickCountSnapshot === 1 ? "click" : "clicks"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Icon name="clock" size={15} />
              {link.expiresAt
                ? `Expires ${new Date(link.expiresAt).toLocaleString([], {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}`
                : "Never expires"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {host && (
            <Button
              variant="secondary"
              icon={copied ? "check" : "copy"}
              onClick={() => copy(shortUrl(host, link.shortCode))}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          )}
          <Button variant="secondary" icon="qr" onClick={loadQr} disabled={qrLoading}>
            QR code
          </Button>
          {!confirmDelete ? (
            <Button variant="danger" icon="trash" onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
          ) : (
            <>
              <Button variant="dangerSolid" icon="trash" onClick={handleDelete} disabled={deleting}>
                {deleting ? "Deleting…" : "Confirm delete"}
              </Button>
              <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </>
          )}
        </div>
      </Card>

      {/* QR code */}
      {(qrUrl || qrLoading) && (
        <Card>
          <CardHeader title="QR code" />
          <div className="px-6 py-5">
            {qrLoading ? (
              <p className="m-0 text-sm text-text-secondary">Generating…</p>
            ) : qrUrl ? (
              <div className="flex flex-wrap items-center gap-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrUrl} alt={`QR code for ${link.shortCode}`} className="h-32 w-32 dark:invert" />
                <ButtonLink
                  href={qrUrl}
                  download={`qr-${link.shortCode}.svg`}
                  variant="secondary"
                  icon="download"
                >
                  Download SVG
                </ButtonLink>
              </div>
            ) : null}
          </div>
        </Card>
      )}

      <div className={PAIR}>
        {/* Link settings */}
        <Card>
          <CardHeader
            title="Link settings"
            action={
              !editing && (
                <Button variant="secondary" icon="edit" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )
            }
          />
          {editing ? (
            <form
              className="flex flex-col gap-4 p-6"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSave();
              }}
            >
              <Field label="Destination URL" htmlFor="edit-destination">
                <MonoInput
                  id="edit-destination"
                  type="url"
                  required
                  value={destUrl}
                  onChange={(e) => setDestUrl(e.target.value)}
                />
              </Field>
              <Field label="Title" htmlFor="edit-title">
                <Input
                  id="edit-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Optional"
                />
              </Field>
              <Field label="Expires at" htmlFor="edit-expires" hint="Empty = never expires">
                <Input
                  id="edit-expires"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </Field>
              {saveError && <Notice tone="danger">{saveError}</Notice>}
              <div className="flex gap-2.5 pt-1">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </Button>
                <Button variant="secondary" onClick={cancelEdit}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <dl className="m-0 px-6 pt-1 pb-3">
              <Row label="Destination">
                <a
                  href={link.destinationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={link.destinationUrl}
                  className="block truncate font-mono text-[13px] text-accent hover:text-accent-hover"
                >
                  {link.destinationUrl}
                </a>
              </Row>
              <Row label="Title">
                {link.title ?? <span className="text-text-tertiary">Not set</span>}
              </Row>
              <Row label="Redirect type">
                <span className="rounded-md bg-track px-2 py-[3px] font-mono text-[13px]">
                  {link.redirectType}
                </span>
              </Row>
              <Row label="Expires">
                {link.expiresAt ? new Date(link.expiresAt).toLocaleString() : "Never"}
              </Row>
              <Row label="Created" last>
                {new Date(link.createdAtUtc).toLocaleString()}
              </Row>
            </dl>
          )}
        </Card>

        {/* Clicks */}
        <Card>
          <CardHeader
            title={`Clicks — last ${analytics?.days ?? 30} days`}
            action={
              analytics && (
                <span className="font-display text-[22px] font-extrabold tabular-nums">
                  {analytics.total.toLocaleString()}{" "}
                  <span className="font-sans text-sm font-medium text-text-secondary">total</span>
                </span>
              )
            }
          />
          <div className="px-5 pt-4 pb-2">
            {analytics ? (
              <ClicksLineChart series={analytics.series} total={analytics.total} />
            ) : (
              <EmptyState icon="chart" className="py-4">
                Analytics are unavailable right now.
              </EmptyState>
            )}
          </div>
        </Card>
      </div>

      {analytics && (
        <div className={PAIR}>
          <Card>
            <CardHeader title="Countries" />
            <div className="flex flex-col gap-4 px-6 py-5">
              {analytics.countries.length > 0 ? (
                <CountriesCard items={analytics.countries} />
              ) : (
                <EmptyState icon="globe">No country data yet.</EmptyState>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader title="Browsers" />
            <div className="flex flex-col gap-4 px-6 py-5">
              {analytics.browsers.length > 0 ? (
                <BrowserBreakdown items={analytics.browsers} />
              ) : (
                <EmptyState icon="chart">No browser data yet.</EmptyState>
              )}
            </div>
          </Card>
        </div>
      )}

      <div className={PAIR}>
        {/* A/B variants */}
        <Card>
          <CardHeader
            title="A/B variants"
            subtitle="Split traffic between destinations"
            action={<Badge>{variants.length}</Badge>}
          />
          <div className="flex flex-col gap-4 px-6 py-5">
            {variants.length === 0 ? (
              <EmptyState icon="split">
                No variants yet — all clicks go to the main destination.
              </EmptyState>
            ) : (
              <ul className="m-0 flex list-none flex-col p-0">
                {variants.map((v) => (
                  <li
                    key={v.id}
                    className="flex items-center gap-3 border-b border-border-subtle py-2.5 text-sm last:border-b-0"
                  >
                    <span className="shrink-0 font-semibold">{v.label}</span>
                    <span
                      className="min-w-0 flex-1 truncate font-mono text-[13px] text-text-nav"
                      title={v.destinationUrl}
                    >
                      {v.destinationUrl}
                    </span>
                    <Badge>Weight {v.weight}</Badge>
                    <Button
                      variant="danger"
                      size="sm"
                      aria-label={`Remove variant ${v.label}`}
                      onClick={() => handleDeleteVariant(v.id)}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <form
              className="flex flex-wrap items-end gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                void handleAddVariant();
              }}
            >
              <Field label="Label" htmlFor="variant-label" className="flex-[1_1_110px]">
                <Input
                  id="variant-label"
                  placeholder="Variant B"
                  value={newVariantLabel}
                  onChange={(e) => setNewVariantLabel(e.target.value)}
                />
              </Field>
              <Field label="Destination URL" htmlFor="variant-url" className="flex-[2_1_200px]">
                <MonoInput
                  id="variant-url"
                  type="url"
                  placeholder="https://example.com/variant-b"
                  value={newVariantUrl}
                  onChange={(e) => setNewVariantUrl(e.target.value)}
                />
              </Field>
              <Field label="Weight" htmlFor="variant-weight" className="w-[84px]">
                <Input
                  id="variant-weight"
                  type="number"
                  min={1}
                  max={100}
                  value={newVariantWeight}
                  onChange={(e) => setNewVariantWeight(Number(e.target.value))}
                />
              </Field>
              <Button
                type="submit"
                icon="plus"
                disabled={!newVariantLabel || !newVariantUrl}
              >
                Add
              </Button>
            </form>
            {variantError && <Notice tone="danger">{variantError}</Notice>}
          </div>
        </Card>

        {/* Geo routes */}
        <Card>
          <CardHeader
            title="Geo routes"
            subtitle="Send visitors to a destination by country"
            action={<Badge>{geoRoutes.length}</Badge>}
          />
          <div className="flex flex-col gap-4 px-6 py-5">
            {geoRoutes.length === 0 ? (
              <EmptyState icon="pin">
                No geo routes yet — every country uses the main destination.
              </EmptyState>
            ) : (
              <ul className="m-0 flex list-none flex-col p-0">
                {geoRoutes.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center gap-3 border-b border-border-subtle py-2.5 text-sm last:border-b-0"
                  >
                    <span className="shrink-0 rounded-md bg-track px-2 py-[3px] font-mono text-[13px] font-medium">
                      {r.countryCode}
                    </span>
                    <span
                      className="min-w-0 flex-1 truncate font-mono text-[13px] text-text-nav"
                      title={r.destinationUrl}
                    >
                      {r.destinationUrl}
                    </span>
                    <Button
                      variant="danger"
                      size="sm"
                      aria-label={`Remove geo route ${r.countryCode}`}
                      onClick={() => handleDeleteGeoRoute(r.id)}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <form
              className="flex flex-wrap items-end gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                void handleAddGeoRoute();
              }}
            >
              <Field label="Country" htmlFor="geo-country" className="w-[84px]">
                <MonoInput
                  id="geo-country"
                  placeholder="US"
                  maxLength={2}
                  value={newGeoCode}
                  onChange={(e) => setNewGeoCode(e.target.value.toUpperCase())}
                  className="text-center uppercase"
                />
              </Field>
              <Field label="Destination URL" htmlFor="geo-url" className="flex-[1_1_220px]">
                <MonoInput
                  id="geo-url"
                  type="url"
                  placeholder="https://example.com/tr"
                  value={newGeoUrl}
                  onChange={(e) => setNewGeoUrl(e.target.value)}
                />
              </Field>
              <Button
                type="submit"
                icon="plus"
                disabled={newGeoCode.length !== 2 || !newGeoUrl}
              >
                Add
              </Button>
            </form>
            {geoError && <Notice tone="danger">{geoError}</Notice>}
          </div>
        </Card>
      </div>
    </>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function Row({
  label,
  last = false,
  children,
}: {
  label: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`grid grid-cols-[110px_minmax(0,1fr)] gap-4 py-3 text-sm sm:grid-cols-[140px_minmax(0,1fr)] ${
        last ? "" : "border-b border-border-subtle"
      }`}
    >
      <dt className="text-text-secondary">{label}</dt>
      <dd className="m-0 min-w-0">{children}</dd>
    </div>
  );
}

function ClicksLineChart({
  series,
  total,
}: {
  series: { date: string; count: number }[];
  total: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();

  useEffect(() => {
    if (!ref.current || series.length === 0) return;
    const colors = readChartTheme();

    const chart = echarts.init(ref.current, null, { renderer: "canvas" });
    chart.setOption({
      backgroundColor: "transparent",
      textStyle: { fontFamily: colors.fontFamily },
      grid: { top: 12, right: 12, bottom: 26, left: 36 },
      xAxis: {
        type: "category",
        data: series.map((p) => p.date.slice(5)),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { fontSize: 11, color: colors.axis },
      },
      yAxis: {
        type: "value",
        minInterval: 1,
        splitLine: { lineStyle: { color: colors.grid } },
        axisLabel: { fontSize: 11, color: colors.axis },
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: colors.surface,
        borderColor: colors.border,
        textStyle: { color: colors.ink, fontSize: 12 },
        formatter: (p: unknown) => {
          const params = p as { name: string; value: number }[];
          return `${params[0].name}: <b>${params[0].value}</b>`;
        },
      },
      series: [
        {
          type: "line",
          data: series.map((p) => p.count),
          lineStyle: { width: 2.5, color: colors.accent, join: "round" },
          itemStyle: { color: colors.surface, borderColor: colors.accent, borderWidth: 2 },
          areaStyle: { color: colors.accent, opacity: 0.12 },
          symbol: "circle",
          // Mark only the days that had clicks, like the reference chart.
          symbolSize: (value: number) => (value > 0 ? 8 : 0),
        },
      ],
    });
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    return () => {
      chart.dispose();
      ro.disconnect();
    };
  }, [series, theme]);

  if (series.length === 0) {
    return (
      <EmptyState icon="chart" className="py-4">
        No click data yet.
      </EmptyState>
    );
  }
  return (
    <div
      ref={ref}
      role="img"
      aria-label={`Clicks per day over the last ${series.length} days: ${total.toLocaleString()} in total`}
      style={{ width: "100%", height: 200 }}
    />
  );
}

/** World choropleth plus a ranked list, so exact figures stay readable. */
function CountriesCard({ items }: { items: { label: string; count: number }[] }) {
  const names = useCountryNames();
  return (
    <>
      <WorldMapChart items={items} height={240} />
      <CountryList items={items} names={names ?? undefined} />
    </>
  );
}

function BrowserBreakdown({ items }: { items: { label: string; count: number }[] }) {
  const total = items.reduce((s, i) => s + i.count, 0);
  return (
    <ul className="m-0 flex list-none flex-col gap-4 p-0">
      {items.slice(0, 8).map((item) => {
        const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
        return (
          <li key={item.label} className="flex flex-col gap-1.5">
            <div className="flex justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 font-medium">
                <BrowserIcon name={item.label} className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="shrink-0 tabular-nums text-text-secondary">
                {item.count.toLocaleString()} · {pct}%
              </span>
            </div>
            <ProgressBar label={`${item.label} share of clicks`} value={pct} />
          </li>
        );
      })}
    </ul>
  );
}
