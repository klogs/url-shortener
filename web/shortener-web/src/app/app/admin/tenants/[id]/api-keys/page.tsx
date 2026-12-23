"use client";

import { use, useMemo } from "react";
import { useSession } from "next-auth/react";
import { ApiKeyManager, type ApiKeyOperations } from "@/components/ApiKeyManager";
import {
  createTenantApiKey,
  listTenantApiKeys,
  revokeTenantApiKey,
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
          }
        : null,
    [id, token]
  );

  return (
    <ApiKeyManager
      ops={ops}
      canEditLimits
      back={{ href: `/app/admin/tenants/${id}`, label: "Tenant detail" }}
      title="API keys"
      description={
        <>
          Keys, scopes and restrictions (IP allowlist, request limits) for tenant{" "}
          <span className="font-mono text-sm">{id}</span>.
        </>
      }
    />
  );
}
