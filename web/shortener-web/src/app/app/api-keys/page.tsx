"use client";

import { useMemo } from "react";
import { useSession } from "next-auth/react";
import { ApiKeyManager, type ApiKeyOperations } from "@/components/ApiKeyManager";
import {
  createMyApiKey,
  deleteMyApiKey,
  listMyApiKeys,
  revokeMyApiKey,
  updateMyApiKey,
} from "@/lib/api";

export default function ApiKeysPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const ops = useMemo<ApiKeyOperations | null>(
    () =>
      token
        ? {
            list: () => listMyApiKeys(token),
            create: (input) => createMyApiKey(token, input),
            update: (keyId, input) => updateMyApiKey(token, keyId, input),
            revoke: (keyId) => revokeMyApiKey(token, keyId),
            remove: (keyId) => deleteMyApiKey(token, keyId),
          }
        : null,
    [token]
  );

  return (
    <ApiKeyManager
      ops={ops}
      canEditLimits={false}
      header={
        <>
          <h1 className="text-2xl font-semibold tracking-tight">API keys</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Create keys for programmatic access and restrict them to your IP addresses. Send the key
            in the <span className="font-mono text-xs">X-Api-Key</span> header.
          </p>
        </>
      }
    />
  );
}
