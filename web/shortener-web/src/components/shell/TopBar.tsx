"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  createPublicLink,
  getTenantUsage,
  type CreateLinkResult,
  type TenantUsage,
} from "@/lib/api";
import { planName } from "@/lib/plans";
import { announceLinksChanged, useCopy, useLinksVersion } from "@/lib/shortLinks";
import { ShortenBar } from "@/components/ui/ShortenBar";
import { Button, IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

/**
 * Panel top bar: quick-shorten field and the plan/quota badge.
 * A created link is announced in a slim row right below the bar.
 */
export function TopBar({ onOpenMenu, menuOpen }: { onOpenMenu: () => void; menuOpen: boolean }) {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const linksVersion = useLinksVersion();

  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateLinkResult | null>(null);
  const [usage, setUsage] = useState<TenantUsage | null>(null);
  const { copied, copy } = useCopy();

  useEffect(() => {
    if (!token) return;
    let alive = true;
    getTenantUsage(token)
      .then((result) => alive && setUsage(result))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [token, linksVersion]);

  async function handleShorten() {
    if (!token || !url.trim()) return;
    setLoading(true);
    setError(null);
    setCreated(null);
    try {
      // Same endpoint the public page uses; with a token the link joins this tenant.
      const result = await createPublicLink(url.trim(), undefined, token);
      setCreated(result);
      setUrl("");
      announceLinksChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <header className="border-b border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-4 sm:px-10">
        <IconButton
          icon="menu"
          label="Open menu"
          tone="bordered"
          aria-expanded={menuOpen}
          aria-controls="app-sidebar-drawer"
          onClick={onOpenMenu}
          className="lg:hidden"
        />
        <ShortenBar
          id="quick-shorten"
          size="compact"
          icon="link"
          placeholder="Paste a long URL to shorten it…"
          value={url}
          onChange={setUrl}
          onSubmit={handleShorten}
          loading={loading}
          className="order-3 basis-full lg:order-none lg:max-w-[640px] lg:flex-[1_1_420px]"
        />
        {usage && <PlanBadge usage={usage} />}
      </div>

      {error && (
        <div role="alert" className="border-t border-border-subtle bg-danger-bg px-4 py-2.5 text-sm font-medium text-danger sm:px-10">
          {error}
        </div>
      )}

      {created && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-subtle bg-success-bg px-4 py-2.5 text-sm sm:px-10"
        >
          <span className="inline-flex items-center gap-2 font-semibold text-success">
            <Icon name="check" size={16} />
            Short link created
          </span>
          <a
            href={created.shortUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 truncate font-mono font-medium text-ink no-underline hover:underline"
          >
            {created.shortUrl.replace(/^https?:\/\//, "")}
          </a>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="secondary" size="sm" icon="copy" onClick={() => copy(created.shortUrl)}>
              {copied ? "Copied" : "Copy"}
            </Button>
            <Link
              href={`/app/links/${created.id}`}
              className="px-1 text-sm font-semibold text-accent no-underline hover:text-accent-hover"
            >
              View →
            </Link>
            <IconButton icon="x" label="Dismiss" onClick={() => setCreated(null)} />
          </div>
        </div>
      )}
    </header>
  );
}

function PlanBadge({ usage }: { usage: TenantUsage }) {
  const { linkCount, limits, plan } = usage;
  const quota =
    limits.maxLinks === -1
      ? `${linkCount.toLocaleString()} links`
      : `${linkCount.toLocaleString()} / ${limits.maxLinks.toLocaleString()} links`;
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-accent-soft px-3 py-[7px] text-[13px] font-semibold text-accent">
      {planName(plan)} plan · {quota}
    </span>
  );
}
