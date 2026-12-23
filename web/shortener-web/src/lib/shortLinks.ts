"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useSession } from "next-auth/react";
import { listDomains, type DomainSummary } from "@/lib/api";

// ── "The tenant's links changed" signal ──────────────────────────────────────
// Links are created from the top bar on any page and deleted on the link page;
// whatever lists links or shows quota subscribes to this counter and refetches
// when it moves.

let linksVersion = 0;
const listeners = new Set<() => void>();

export function announceLinksChanged(): void {
  linksVersion += 1;
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** Changes every time a link is created or deleted in this tab. Use it as an effect dependency. */
export function useLinksVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => linksVersion,
    () => 0
  );
}

// ── Short-link hosts ─────────────────────────────────────────────────────────
// The list/detail endpoints return a short code (and, for detail, a domainId) but
// no host. A link lives either on one of the tenant's own domains or on the shared
// platform domain, which is the host this app itself is served from.

/** The tenant's domains; `null` until loaded (or if loading failed). */
export function useTenantDomains(): DomainSummary[] | null {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const [domains, setDomains] = useState<DomainSummary[] | null>(null);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    listDomains(token)
      .then((result) => alive && setDomains(result))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [token]);

  return domains;
}

function platformHost(): string | null {
  return typeof window === "undefined" ? null : window.location.host;
}

/** Host of a link whose domain is known (link detail). */
export function hostForDomain(domains: DomainSummary[] | null, domainId: string): string | null {
  if (!domains) return null;
  return domains.find((d) => d.id === domainId)?.host ?? platformHost();
}

/**
 * Host shared by every link of the tenant, for lists where the API does not say
 * which domain a link is on. `null` when links could be spread over several
 * hosts — callers then show the bare code and offer no copy button.
 */
export function sharedLinkHost(domains: DomainSummary[] | null): string | null {
  const platform = platformHost();
  if (!domains || !platform) return null;
  const hosts = new Set([platform, ...domains.map((d) => d.host)]);
  return hosts.size === 1 ? platform : null;
}

export function shortUrl(host: string, shortCode: string): string {
  return `https://${host}/${shortCode}`;
}

// ── Clipboard ────────────────────────────────────────────────────────────────

/**
 * Copy-to-clipboard with a short "copied" state.
 * `copied` holds the key of the most recent copy for two seconds.
 */
export function useCopy(): { copied: string | null; copy: (text: string, key?: string) => void } {
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = (text: string, key = "default") => {
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied(key))
      .catch(() => undefined);
  };

  return { copied, copy };
}
