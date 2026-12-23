"use client";

import { useMemo } from "react";
import { useSession } from "next-auth/react";
import { ApiKeyManager, type ApiKeyOperations } from "@/components/ApiKeyManager";
import { Code } from "@/components/ui/PageHeader";
import {
  createMyApiKey,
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
          }
        : null,
    [token]
  );

  return (
    <ApiKeyManager
      ops={ops}
      canEditLimits={false}
      title="API keys"
      description={
        <>
          Create keys for programmatic access and restrict them to your IP addresses. Send the key
          in the <Code>X-Api-Key</Code> header.
        </>
      }
    />
  );
}
