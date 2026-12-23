"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { createPublicLink, type CreateLinkResult } from "@/lib/api";
import { useCopy } from "@/lib/shortLinks";
import { ShortenBar } from "@/components/ui/ShortenBar";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Form";
import { Icon } from "@/components/ui/Icon";

/** Public shortening form: the hero bar plus its result / error feedback. */
export default function ShortenForm() {
  const { data: session } = useSession();
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<CreateLinkResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { copied, copy } = useCopy();

  async function handleSubmit() {
    setError(null);
    setResult(null);
    setLoading(true);

    try {
      const data = await createPublicLink(url.trim(), undefined, session?.accessToken);
      setResult(data);
      setUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ShortenBar
        id="destination-url"
        size="hero"
        showLabel
        placeholder="https://example.com/a-very-long-link-you-want-to-share"
        value={url}
        onChange={setUrl}
        onSubmit={handleSubmit}
        loading={loading}
      />

      {error && <Notice tone="danger">{error}</Notice>}

      {result && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-border bg-surface px-5 py-4"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-success-bg text-success">
            <Icon name="check" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-text-secondary">
              Your short link
            </span>
            <a
              href={result.shortUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate font-mono text-[17px] font-medium text-ink no-underline hover:text-accent hover:underline"
            >
              {result.shortUrl}
            </a>
            {result.expiresAt && (
              <span className="text-[13px] text-text-secondary">
                Expires {new Date(result.expiresAt).toLocaleDateString()}
              </span>
            )}
          </div>
          <Button variant="secondary" icon="copy" onClick={() => copy(result.shortUrl)}>
            {copied ? "Copied!" : "Copy"}
          </Button>
        </div>
      )}
    </div>
  );
}
