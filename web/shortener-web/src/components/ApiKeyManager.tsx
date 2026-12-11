"use client";

import { useCallback, useEffect, useState } from "react";
import {
  API_KEY_SCOPES,
  API_KEY_SCOPE_DESCRIPTIONS,
  type ApiKeyDto,
  type ApiKeyInput,
  type CreatedApiKey,
} from "@/lib/api";

type EditorState = { mode: "create" } | { mode: "edit"; key: ApiKeyDto } | null;

/** Data operations, already bound to the access token and (for admins) the tenant. */
export interface ApiKeyOperations {
  list: () => Promise<ApiKeyDto[]>;
  create: (input: ApiKeyInput) => Promise<CreatedApiKey>;
  update: (keyId: string, input: ApiKeyInput) => Promise<ApiKeyDto>;
  revoke: (keyId: string) => Promise<void>;
  /** Permanent delete. */
  remove: (keyId: string) => Promise<void>;
}

/**
 * Shared API key management UI. Admins can set request limits; tenants see them read-only.
 * Pass `ops` only once the session is ready.
 */
export function ApiKeyManager({
  ops,
  header,
  canEditLimits,
}: {
  ops: ApiKeyOperations | null;
  header: React.ReactNode;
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

  const handleDelete = async (key: ApiKeyDto) => {
    if (!ops) return;
    if (
      !window.confirm(
        `Permanently delete "${key.name}"? Clients using it will stop working and this cannot be undone.`
      )
    ) {
      return;
    }
    try {
      await ops.remove(key.id);
      await reload();
    } catch (err: unknown) {
      setError((err as { message?: string }).message ?? "Failed to delete API key.");
    }
  };

  const visibleKeys = showRevoked ? keys : keys.filter((k) => !k.isRevoked);
  const revokedCount = keys.filter((k) => k.isRevoked).length;

  if (loading || !ops) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-zinc-400">Loading…</div>
    );
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>{header}</div>
        <button
          onClick={() => {
            setCreated(null);
            setEditor({ mode: "create" });
          }}
          className="shrink-0 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 px-4 py-2 text-sm font-medium hover:bg-zinc-700 dark:hover:bg-zinc-200 transition-colors"
        >
          New API key
        </button>
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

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

      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-left">
              <Th>Name</Th>
              <Th>Key</Th>
              <Th>Scopes</Th>
              <Th>IP allowlist</Th>
              <Th>Limits</Th>
              <Th>Expires</Th>
              <Th>Last used</Th>
              <Th>Status</Th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {visibleKeys.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-zinc-400">
                  No API keys yet.
                </td>
              </tr>
            )}
            {visibleKeys.map((k) => (
              <tr key={k.id} className={k.isRevoked ? "opacity-50" : undefined}>
                <td className="px-4 py-3 font-medium text-zinc-800 dark:text-zinc-200">{k.name}</td>
                <td className="px-4 py-3 font-mono text-xs text-zinc-500">{k.keyPrefix}…</td>
                <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400">
                  {k.scopes.join(", ")}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400">
                  {k.allowedIps.length === 0 ? (
                    <span className="text-zinc-400">Any IP</span>
                  ) : (
                    <div className="space-y-0.5 font-mono" title={k.allowedIps.join("\n")}>
                      {k.allowedIps.slice(0, 3).map((ip) => (
                        <div key={ip}>{ip}</div>
                      ))}
                      {k.allowedIps.length > 3 && (
                        <div className="text-zinc-400">+{k.allowedIps.length - 3} more</div>
                      )}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                  <div>{k.requestsPerMinute ? `${k.requestsPerMinute} / min` : "∞ / min"}</div>
                  <div>{k.requestsPerDay ? `${k.requestsPerDay} / day` : "∞ / day"}</div>
                </td>
                <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                  {k.expiresAt ? new Date(k.expiresAt).toLocaleString() : "Never"}
                </td>
                <td
                  className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap"
                  title={k.lastUsedAtUtc ? new Date(k.lastUsedAtUtc).toLocaleString() : undefined}
                >
                  {k.lastUsedAtUtc ? formatRelative(k.lastUsedAtUtc) : <span className="text-zinc-400">Never</span>}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge apiKey={k} />
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {!k.isRevoked && (
                    <>
                      <button
                        onClick={() => {
                          setCreated(null);
                          setEditor({ mode: "edit", key: k });
                        }}
                        className="text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleRevoke(k)}
                        className="ml-3 text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                      >
                        Revoke
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => handleDelete(k)}
                    className="ml-3 text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {revokedCount > 0 && (
        <label className="flex items-center gap-2 text-xs text-zinc-500">
          <input
            type="checkbox"
            checked={showRevoked}
            onChange={(e) => setShowRevoked(e.target.checked)}
          />
          Show revoked keys ({revokedCount})
        </label>
      )}
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-4 py-3 font-medium text-zinc-500 dark:text-zinc-400">{children}</th>;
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

function StatusBadge({ apiKey }: { apiKey: ApiKeyDto }) {
  const expired = apiKey.expiresAt !== null && new Date(apiKey.expiresAt) <= new Date();
  const [label, cls] = apiKey.isRevoked
    ? ["Revoked", "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400"]
    : expired
      ? ["Expired", "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400"]
      : ["Active", "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-400"];
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{label}</span>
  );
}

function CreatedKeyBanner({
  created,
  onDismiss,
}: {
  created: CreatedApiKey;
  onDismiss: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border border-green-300 dark:border-green-800 bg-green-50 dark:bg-green-950/40 p-4 space-y-2">
      <p className="text-sm font-medium text-green-800 dark:text-green-300">
        API key &quot;{created.name}&quot; created. Copy it now — it will not be shown again.
      </p>
      <div className="flex items-center gap-2">
        <code className="flex-1 break-all rounded-md bg-white dark:bg-zinc-900 border border-green-200 dark:border-green-900 px-3 py-2 font-mono text-xs">
          {created.rawKey}
        </code>
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(created.rawKey);
            setCopied(true);
          }}
          className="rounded-lg border border-green-300 dark:border-green-800 px-3 py-2 text-xs font-medium hover:bg-green-100 dark:hover:bg-green-900"
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <button onClick={onDismiss} className="px-2 text-xs text-zinc-500 hover:underline">
          Dismiss
        </button>
      </div>
      <p className="text-xs text-zinc-500">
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

  const inputCls =
    "w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-400";

  return (
    <form
      onSubmit={submit}
      className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-5"
    >
      <h2 className="text-base font-semibold text-zinc-800 dark:text-zinc-200">
        {initial ? `Edit "${initial.name}"` : "New API key"}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Name">
          <input
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
            placeholder="e.g. CRM integration"
          />
        </Field>
        <Field label="Expires at" hint="Empty = never expires">
          <input
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className={inputCls}
          />
        </Field>
      </div>

      <Field label="Scopes">
        <div className="flex flex-wrap gap-4">
          {allScopes.map((s) => (
            <label
              key={s}
              className="flex items-center gap-2 text-sm font-mono"
              title={API_KEY_SCOPE_DESCRIPTIONS[s]}
            >
              <input
                type="checkbox"
                checked={scopes.includes(s)}
                onChange={(e) =>
                  setScopes((prev) =>
                    e.target.checked ? [...prev, s] : prev.filter((x) => x !== s)
                  )
                }
              />
              {s}
            </label>
          ))}
        </div>
      </Field>

      <div className="border-t border-zinc-100 dark:border-zinc-800 pt-4 space-y-4">
        <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Restrictions</h3>

        <Field
          label="IP allowlist"
          hint="One IP or CIDR range per line (e.g. 203.0.113.7 or 10.0.0.0/8). Empty = any IP."
        >
          <textarea
            rows={4}
            value={allowedIps}
            onChange={(e) => setAllowedIps(e.target.value)}
            className={`${inputCls} font-mono`}
            placeholder={"203.0.113.7\n10.0.0.0/8\n2001:db8::/32"}
          />
        </Field>

        {canEditLimits ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Requests per minute" hint="Empty = unlimited">
              <input
                type="number"
                min={1}
                step={1}
                value={perMinute}
                onChange={(e) => setPerMinute(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Requests per day (UTC)" hint="Empty = unlimited">
              <input
                type="number"
                min={1}
                step={1}
                value={perDay}
                onChange={(e) => setPerDay(e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>
        ) : (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Request limits:{" "}
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {initial?.requestsPerMinute ? `${initial.requestsPerMinute} / min` : "∞ / min"},{" "}
              {initial?.requestsPerDay ? `${initial.requestsPerDay} / day` : "∞ / day"}
            </span>
            . Limits are managed by an administrator.
          </p>
        )}
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-900"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 px-4 py-2 text-sm font-medium hover:bg-zinc-700 dark:hover:bg-zinc-200 disabled:opacity-50 transition-colors"
        >
          {saving ? "Saving…" : initial ? "Save changes" : "Create key"}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-zinc-400">{hint}</p>}
    </div>
  );
}
