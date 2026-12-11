"use client";

import { use, useMemo } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { ApiKeyManager, type ApiKeyOperations } from "@/components/ApiKeyManager";
import {
  createTenantApiKey,
  listTenantApiKeys,
  revokeTenantApiKey,
  deleteTenantApiKey,
  updateTenantApiKey,
} from "@/lib/api";

export default function AdminTenantApiKeysPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: session } = useSession();
  const token = session?.accessToken;

  const ops = useMemo<ApiKeyOperations | null>(
    () =>
      token
        ? {
            list: () => listTenantApiKeys(token, id),
            create: (input) => createTenantApiKey(token, id, input),
            update: (keyId, input) => updateTenantApiKey(token, id, keyId, input),
            revoke: (keyId) => revokeTenantApiKey(token, id, keyId),
            remove: (keyId) => deleteTenantApiKey(token, id, keyId),
          }
        : null,
    [id, token]
  );

  return (
    <ApiKeyManager
      ops={ops}
      canEditLimits
      header={
        <>
          <Link
            href={`/app/admin/tenants/${id}`}
            className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            ← Tenant detail
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">API keys</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Keys, scopes and restrictions (IP allowlist, request limits) for tenant{" "}
            <span className="font-mono text-xs">{id}</span>.
          </p>
        </>
      }
    />
  );
}
