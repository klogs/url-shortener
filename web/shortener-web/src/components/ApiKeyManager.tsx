"use client";

import { useCallback, useEffect, useState } from "react";
import {
  API_KEY_SCOPES,
  API_KEY_SCOPE_DESCRIPTIONS,
  type ApiKeyDto,
  type ApiKeyInput,
  type CreatedApiKey,
} from "@/lib/api";
import { useCopy } from "@/lib/shortLinks";
import { BackLink, PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, PageStatus } from "@/components/ui/Card";
import { ActionsHeader, DataTable, EmptyRow } from "@/components/ui/DataTable";
import { Field, Input, Notice, Textarea } from "@/components/ui/Form";
import { Icon } from "@/components/ui/Icon";
import { StatusPill } from "@/components/ui/StatusPill";

type EditorState = { mode: "create" } | { mode: "edit"; key: ApiKeyDto } | null;

/** Data operations, already bound to the access token and (for admins) the tenant. */
export interface ApiKeyOperations {
  list: () => Promise<ApiKeyDto[]>;
  create: (input: ApiKeyInput) => Promise<CreatedApiKey>;
  update: (keyId: string, input: ApiKeyInput) => Promise<ApiKeyDto>;
  revoke: (keyId: string) => Promise<void>;
}

/**
 * Shared API key management UI. Admins can set request limits; tenants see them read-only.
 * Pass `ops` only once the session is ready.
 */
export function ApiKeyManager({
  ops,
  title,
  description,
  back,
  canEditLimits,
}: {
  ops: ApiKeyOperations | null;
  title: string;
  description: React.ReactNode;
  /** Parent page, shown as a "← label" link above the title. */
  back?: { href: string; label: string };
  canEditLimits: boolean;
}) {
  const [keys, setKeys] = useState<ApiKeyDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState>(null);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);
  const [showRevoked, setShowRevoked] = useState(false);

  const reload = useCallback(async () => {
    if (!ops) return;
    try {
      setKeys(await ops.list());
      setError(null);
    } catch (err: unknown) {
      setError((err as { message?: string }).message ?? "Failed to load API keys.");
    }
  }, [ops]);

  useEffect(() => {
    if (!ops) return;
    ops
      .list()
      .then(setKeys)
      .catch((err: unknown) =>
        setError((err as { message?: string }).message ?? "Failed to load API keys.")
      )
      .finally(() => setLoading(false));
  }, [ops]);

  const handleRevoke = async (key: ApiKeyDto) => {
    if (!ops) return;
    if (!window.confirm(`Revoke "${key.name}"? Clients using it will stop working immediately.`)) {
      return;
    }
    try {
      await ops.revoke(key.id);
      await reload();
    } catch (err: unknown) {
      setError((err as { message?: string }).message ?? "Failed to revoke API key.");
    }
  };

  const visibleKeys = showRevoked ? keys : keys.filter((k) => !k.isRevoked);
  const revokedCount = keys.filter((k) => k.isRevoked).length;

  const header = (
    <>
      {back && <BackLink href={back.href}>{back.label}</BackLink>}
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button
            icon="plus"
            disabled={!ops}
            onClick={() => {
              setCreated(null);
              setEditor({ mode: "create" });
            }}
          >
            New API key
          </Button>
        }
      />
    </>
  );

  if (loading || !ops) {
    return (
      <>
        {header}
        <PageStatus>Loading…</PageStatus>
      </>
    );
  }

  return (
    <>
      {header}

      {error && <Notice tone="danger">{error}</Notice>}

      {created && <CreatedKeyBanner created={created} onDismiss={() => setCreated(null)} />}

      {editor && (
        <ApiKeyEditor
          key={editor.mode === "edit" ? editor.key.id : "create"}
          initial={editor.mode === "edit" ? editor.key : null}
          canEditLimits={canEditLimits}
          onCancel={() => setEditor(null)}
          onSubmit={async (input) => {
            if (editor.mode === "create") {
              setCreated(await ops.create(input));
            } else {
              await ops.update(editor.key.id, input);
            }
            setEditor(null);
            await reload();
          }}
        />
      )}

      <Card>
        <DataTable caption="API keys" minWidth={980}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Key</th>
              <th scope="col">Scopes</th>
              <th scope="col">IP allowlist</th>
              <th scope="col">Limits</th>
              <th scope="col">Expires</th>
              <th scope="col">Last used</th>
              <th scope="col">Status</th>
              <ActionsHeader />
            </tr>
          </thead>
          <tbody>
            {visibleKeys.length === 0 && <EmptyRow colSpan={9}>No API keys yet.</EmptyRow>}
            {visibleKeys.map((k) => (
              <tr key={k.id} className={k.isRevoked ? "opacity-60" : undefined}>
                <th scope="row" className="font-semibold">
                  {k.name}
                </th>
                <td className="font-mono text-[13px] text-text-secondary">{k.keyPrefix}…</td>
                <td>
                  <div className="flex flex-col gap-0.5 font-mono text-[13px] text-text-nav">
                    {k.scopes.map((scope) => (
                      <span key={scope}>{scope}</span>
                    ))}
                  </div>
                </td>
                <td className="text-[13px] text-text-nav">
                  {k.allowedIps.length === 0 ? (
                    <span className="text-text-tertiary">Any IP</span>
                  ) : (
                    <div className="flex flex-col gap-0.5 font-mono" title={k.allowedIps.join("\n")}>
                      {k.allowedIps.slice(0, 3).map((ip) => (
                        <span key={ip}>{ip}</span>
                      ))}
                      {k.allowedIps.length > 3 && (
                        <span className="font-sans text-text-tertiary">
                          +{k.allowedIps.length - 3} more
                        </span>
                      )}
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap text-[13px] text-text-nav">
                  <div>{k.requestsPerMinute ? `${k.requestsPerMinute} / min` : "∞ / min"}</div>
                  <div>{k.requestsPerDay ? `${k.requestsPerDay} / day` : "∞ / day"}</div>
                </td>
                <td className="whitespace-nowrap text-[13px] text-text-secondary">
                  {k.expiresAt ? new Date(k.expiresAt).toLocaleString() : "Never"}
                </td>
                <td
                  className="whitespace-nowrap text-[13px] text-text-secondary"
                  title={k.lastUsedAtUtc ? new Date(k.lastUsedAtUtc).toLocaleString() : undefined}
                >
                  {k.lastUsedAtUtc ? formatRelative(k.lastUsedAtUtc) : "Never"}
                </td>
                <td>
                  <KeyStatusPill apiKey={k} />
                </td>
                <td>
                  {!k.isRevoked && (
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Edit ${k.name}`}
                        onClick={() => {
                          setCreated(null);
                          setEditor({ mode: "edit", key: k });
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        aria-label={`Revoke ${k.name}`}
                        onClick={() => handleRevoke(k)}
                      >
                        Revoke
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </Card>

      {revokedCount > 0 && (
        <label className="flex cursor-pointer items-center gap-2.5 self-start text-sm text-text-secondary">
          <input
            type="checkbox"
            checked={showRevoked}
            onChange={(e) => setShowRevoked(e.target.checked)}
            className="h-[18px] w-[18px]"
          />
          Show revoked keys ({revokedCount})
        </label>
      )}
    </>
  );
}

function formatRelative(iso: string): string {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(iso).toLocaleDateString();
}

function KeyStatusPill({ apiKey }: { apiKey: ApiKeyDto }) {
  const expired = apiKey.expiresAt !== null && new Date(apiKey.expiresAt) <= new Date();
  if (apiKey.isRevoked) return <StatusPill tone="danger">Revoked</StatusPill>;
  if (expired) return <StatusPill tone="warning">Expired</StatusPill>;
  return <StatusPill tone="success">Active</StatusPill>;
}

function CreatedKeyBanner({
  created,
  onDismiss,
}: {
  created: CreatedApiKey;
  onDismiss: () => void;
}) {
  const { copied, copy } = useCopy();
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-card border border-border bg-surface p-6"
    >
      <p className="m-0 flex items-center gap-2 text-[15px] font-semibold text-success">
        <Icon name="check" />
        API key &quot;{created.name}&quot; created. Copy it now — it will not be shown again.
      </p>
      <div className="flex flex-wrap items-center gap-2.5">
        <code className="min-w-0 flex-[1_1_280px] break-all rounded-control bg-inverse px-3.5 py-3 font-mono text-sm text-on-inverse-soft">
          {created.rawKey}
        </code>
        <Button variant="secondary" icon={copied ? "check" : "copy"} onClick={() => copy(created.rawKey)}>
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button variant="secondary" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
      <p className="m-0 text-[13px] text-text-secondary">
        Send it in the <span className="font-mono">X-Api-Key</span> header.
      </p>
    </div>
  );
}

// datetime-local works in local time without a zone; convert to/from ISO (UTC).
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

function parseLimit(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isInteger(n) && n > 0 ? n : NaN;
}

function ApiKeyEditor({
  initial,
  canEditLimits,
  onCancel,
  onSubmit,
}: {
  initial: ApiKeyDto | null;
  canEditLimits: boolean;
  onCancel: () => void;
  onSubmit: (input: ApiKeyInput) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [scopes, setScopes] = useState<string[]>(initial?.scopes ?? ["links:write"]);
  const [expiresAt, setExpiresAt] = useState(toLocalInput(initial?.expiresAt ?? null));
  const [allowedIps, setAllowedIps] = useState((initial?.allowedIps ?? []).join("\n"));
  const [perMinute, setPerMinute] = useState(initial?.requestsPerMinute?.toString() ?? "");
  const [perDay, setPerDay] = useState(initial?.requestsPerDay?.toString() ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allScopes = Array.from(new Set([...API_KEY_SCOPES, ...scopes]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const rpm = parseLimit(perMinute);
    const rpd = parseLimit(perDay);
    if (Number.isNaN(rpm) || Number.isNaN(rpd)) {
      setError("Limits must be positive whole numbers (leave empty for unlimited).");
      return;
    }
    if (scopes.length === 0) {
      setError("Select at least one scope.");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        scopes,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        allowedIps: allowedIps
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        requestsPerMinute: rpm,
        requestsPerDay: rpd,
      });
    } catch (err: unknown) {
      setError((err as { message?: string }).message ?? "Failed to save API key.");
    } finally {
      setSaving(false);
    }
  };

  const limitsSummary = `${
    initial?.requestsPerMinute ? `${initial.requestsPerMinute} / min` : "∞ / min"
  }, ${initial?.requestsPerDay ? `${initial.requestsPerDay} / day` : "∞ / day"}`;

  return (
    <Card>
      <CardHeader
        title={initial ? `Edit "${initial.name}"` : "New API key"}
        subtitle={
          initial
            ? "Changes apply to the next request made with this key."
            : "Shown once after creation — store it somewhere safe."
        }
      />
      <form onSubmit={submit} className="grid grid-cols-1 gap-5 p-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Name" htmlFor="key-name">
              <Input
                id="key-name"
                required
                maxLength={200}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. CRM integration"
              />
            </Field>
            <Field label="Expires at" htmlFor="key-expires" hint="Empty = never expires">
              <Input
                id="key-expires"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </Field>
          </div>

          <Field
            label="IP allowlist"
            htmlFor="key-ips"
            hint="One IP or CIDR range per line. Empty = any IP."
          >
            <Textarea
              id="key-ips"
              mono
              rows={4}
              value={allowedIps}
              onChange={(e) => setAllowedIps(e.target.value)}
              placeholder={"203.0.113.7\n10.0.0.0/8\n2001:db8::/32"}
            />
          </Field>

          {canEditLimits && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label="Requests / minute" htmlFor="key-rpm" hint="Empty = unlimited">
                <Input
                  id="key-rpm"
                  type="number"
                  min={1}
                  step={1}
                  value={perMinute}
                  onChange={(e) => setPerMinute(e.target.value)}
                />
              </Field>
              <Field label="Requests / day (UTC)" htmlFor="key-rpd" hint="Empty = unlimited">
                <Input
                  id="key-rpd"
                  type="number"
                  min={1}
                  step={1}
                  value={perDay}
                  onChange={(e) => setPerDay(e.target.value)}
                />
              </Field>
            </div>
          )}
        </div>

        <fieldset className="m-0 flex min-w-0 flex-col gap-2.5 border-0 p-0">
          <legend className="mb-2 p-0 text-sm font-semibold">Scopes</legend>
          {allScopes.map((s) => (
            <label
              key={s}
              htmlFor={`key-scope-${s}`}
              className="flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-control border border-border-strong bg-surface px-3.5 py-2 transition-colors has-checked:border-accent has-checked:bg-accent-softer"
            >
              <input
                id={`key-scope-${s}`}
                type="checkbox"
                className="h-[18px] w-[18px] shrink-0"
                checked={scopes.includes(s)}
                onChange={(e) =>
                  setScopes((prev) =>
                    e.target.checked ? [...prev, s] : prev.filter((x) => x !== s)
                  )
                }
              />
              <span className="font-mono text-sm">{s}</span>
              {API_KEY_SCOPE_DESCRIPTIONS[s] && (
                <span className="ml-auto text-right text-[13px] text-text-secondary">
                  {API_KEY_SCOPE_DESCRIPTIONS[s]}
                </span>
              )}
            </label>
          ))}
        </fieldset>

        {error && <Notice tone="danger" className="col-span-full">{error}</Notice>}

        <div className="col-span-full flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          {canEditLimits ? (
            <span />
          ) : (
            <span className="inline-flex items-center gap-2 text-sm text-text-secondary">
              <Icon name="lock" size={15} />
              Request limits: {limitsSummary} · managed by an administrator
            </span>
          )}
          <div className="flex gap-2.5">
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : initial ? "Save changes" : "Create key"}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}
