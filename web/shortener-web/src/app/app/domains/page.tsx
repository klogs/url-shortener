"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { listDomains, setDefaultDomain, type DomainSummary } from "@/lib/api";
import { useCopy } from "@/lib/shortLinks";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, IconButton } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, EmptyState, PageStatus } from "@/components/ui/Card";
import { ActionsHeader, DataTable } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Form";
import { Icon } from "@/components/ui/Icon";
import { StatusPill } from "@/components/ui/StatusPill";

const BASE = process.env.BACKEND_API_URL ?? "";

const DNS_EXAMPLE = "go.example.com. CNAME shortener.yourdomain.com.";

export default function DomainsPage() {
  const { data: session, status } = useSession();
  const [domains, setDomains] = useState<DomainSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add domain form
  const [addHost, setAddHost] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Verify state per domain
  const [verifying, setVerifying] = useState<Record<string, boolean>>({});
  const [verifyResult, setVerifyResult] = useState<Record<string, string>>({});

  // Remove state per domain
  const [removing, setRemoving] = useState<Record<string, boolean>>({});
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  // Set-default state
  const [settingDefault, setSettingDefault] = useState<Record<string, boolean>>({});

  const { copied, copy } = useCopy();
  const token = session?.accessToken;

  useEffect(() => {
    if (status === "loading" || !token) return;
    listDomains(token)
      .then(setDomains)
      .catch((err: unknown) => setError((err as { message?: string }).message ?? "Failed to load domains"))
      .finally(() => setLoading(false));
  }, [token, status]);

  async function handleAdd() {
    if (!token || !addHost.trim()) return;
    setAdding(true);
    setAddError(null);
    try {
      const res = await fetch(`${BASE}/api/v1/domains`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ host: addHost.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { detail?: string };
        throw new Error(body.detail ?? `Failed (${res.status})`);
      }
      const newDomain = await res.json() as DomainSummary;
      setDomains((prev) => [...prev, newDomain]);
      setAddHost("");
    } catch (err: unknown) {
      setAddError((err as { message?: string }).message ?? "Failed to add domain.");
    } finally {
      setAdding(false);
    }
  }

  async function handleVerify(domainId: string) {
    if (!token) return;
    setVerifying((v) => ({ ...v, [domainId]: true }));
    setVerifyResult((v) => ({ ...v, [domainId]: "" }));
    try {
      const res = await fetch(`${BASE}/api/v1/domains/${domainId}/verify`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setDomains((prev) =>
          prev.map((d) => (d.id === domainId ? { ...d, isVerified: true } : d))
        );
        setVerifyResult((v) => ({ ...v, [domainId]: "Verified!" }));
      } else {
        const body = await res.json().catch(() => ({})) as { detail?: string };
        setVerifyResult((v) => ({ ...v, [domainId]: body.detail ?? "Verification failed." }));
      }
    } catch {
      setVerifyResult((v) => ({ ...v, [domainId]: "Network error." }));
    } finally {
      setVerifying((v) => ({ ...v, [domainId]: false }));
    }
  }

  async function handleSetDefault(domainId: string) {
    if (!token) return;
    setSettingDefault((s) => ({ ...s, [domainId]: true }));
    try {
      await setDefaultDomain(token, domainId);
      setDomains((prev) =>
        prev.map((d) => ({ ...d, isDefault: d.id === domainId }))
      );
    } catch {
      // silently ignore
    } finally {
      setSettingDefault((s) => ({ ...s, [domainId]: false }));
    }
  }

  async function handleRemove(domainId: string) {
    if (!token) return;
    setRemoving((r) => ({ ...r, [domainId]: true }));
    try {
      const res = await fetch(`${BASE}/api/v1/domains/${domainId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok || res.status === 404) {
        setDomains((prev) => prev.filter((d) => d.id !== domainId));
        setConfirmRemove(null);
      }
    } finally {
      setRemoving((r) => ({ ...r, [domainId]: false }));
    }
  }

  const header = (
    <PageHeader
      title="Domains"
      description="Custom domains for your short links. Add a domain, then add a CNAME DNS record pointing to your shortener instance and click Verify."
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

  return (
    <>
      {header}

      {error && <Notice tone="danger">{error}</Notice>}

      {/* Add domain */}
      <Card padded className="flex flex-col gap-3">
        <label htmlFor="add-domain" className="text-sm font-semibold text-ink">
          Add domain
        </label>
        <form
          className="flex flex-wrap items-center gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            void handleAdd();
          }}
        >
          <div className="flex flex-[1_1_320px] items-center gap-2.5 rounded-xl border-[1.5px] border-accent bg-surface px-3.5 shadow-focus">
            <Icon name="globe" className="text-accent" />
            <input
              id="add-domain"
              type="text"
              placeholder="go.example.com"
              value={addHost}
              onChange={(e) => setAddHost(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 border-0 bg-transparent py-[13px] font-mono text-[15px] text-ink outline-none"
            />
          </div>
          <Button type="submit" icon="plus" disabled={adding || !addHost.trim()}>
            {adding ? "Adding…" : "Add domain"}
          </Button>
        </form>
        {addError && <Notice tone="danger">{addError}</Notice>}
      </Card>

      {/* Domain list */}
      <Card>
        <CardHeader title="Your domains" />
        {domains.length === 0 ? (
          <EmptyState icon="globe" className="px-6 py-6">
            No domains yet.
          </EmptyState>
        ) : (
          <DataTable caption="Your domains" minWidth={720}>
            <thead>
              <tr>
                <th scope="col" className="w-[30%]">Host</th>
                <th scope="col" className="w-[16%]">Status</th>
                <th scope="col" className="w-[16%]">Default</th>
                <th scope="col" className="w-[14%]">Added</th>
                <ActionsHeader />
              </tr>
            </thead>
            <tbody>
              {domains.map((domain) => (
                <tr key={domain.id}>
                  <th scope="row" className="font-mono text-sm">
                    {domain.host}
                  </th>
                  <td>
                    {domain.isVerified ? (
                      <StatusPill tone="success">Verified</StatusPill>
                    ) : (
                      <StatusPill tone="warning">Pending</StatusPill>
                    )}
                  </td>
                  <td>
                    {domain.isDefault ? (
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent">
                        <Icon name="star" size={14} />
                        Default
                      </span>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleSetDefault(domain.id)}
                        disabled={settingDefault[domain.id]}
                      >
                        {settingDefault[domain.id] ? "Setting…" : "Set default"}
                      </Button>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-text-secondary">
                    {new Date(domain.createdAtUtc).toLocaleDateString()}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-2">
                      {verifyResult[domain.id] && (
                        <span
                          role="status"
                          className={`text-[13px] font-medium ${
                            verifyResult[domain.id] === "Verified!" ? "text-success" : "text-danger"
                          }`}
                        >
                          {verifyResult[domain.id]}
                        </span>
                      )}
                      {!domain.isVerified && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleVerify(domain.id)}
                          disabled={verifying[domain.id]}
                        >
                          {verifying[domain.id] ? "Checking…" : "Verify"}
                        </Button>
                      )}
                      {confirmRemove === domain.id ? (
                        <>
                          <Button
                            variant="dangerSolid"
                            size="sm"
                            onClick={() => handleRemove(domain.id)}
                            disabled={removing[domain.id]}
                          >
                            {removing[domain.id] ? "Removing…" : "Confirm"}
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => setConfirmRemove(null)}>
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="danger"
                          size="sm"
                          aria-label={`Remove ${domain.host}`}
                          onClick={() => setConfirmRemove(domain.id)}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Card>

      {/* DNS setup */}
      <Card padded className="flex flex-col gap-3.5">
        <CardTitle>DNS setup</CardTitle>
        <p className="m-0 text-[15px] leading-normal text-text-secondary">
          Add a CNAME record for your subdomain pointing to your shortener hostname, then click Verify.
        </p>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-inverse px-[18px] py-4">
          <code className="min-w-0 overflow-x-auto whitespace-nowrap font-mono text-sm text-on-inverse-soft">
            go.example.com. <span className="text-on-ink-accent">CNAME</span> shortener.yourdomain.com.
          </code>
          <IconButton
            icon={copied === "dns" ? "check" : "copy"}
            iconSize={16}
            tone="inverse"
            label={copied === "dns" ? "Copied" : "Copy DNS record"}
            onClick={() => copy(DNS_EXAMPLE, "dns")}
          />
        </div>
      </Card>
    </>
  );
}
