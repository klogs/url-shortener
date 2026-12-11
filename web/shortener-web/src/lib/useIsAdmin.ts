"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { getMe } from "@/lib/api";

// One request per access token, shared by the sidebar and the admin pages.
let cached: { token: string; promise: Promise<boolean> } | null = null;

function fetchIsAdmin(token: string): Promise<boolean> {
  if (cached?.token !== token) {
    const promise = getMe(token)
      .then((me) => me.isAdmin)
      .catch(() => {
        cached = null; // allow a retry on the next render
        return false;
      });
    cached = { token, promise };
  }
  return cached.promise;
}

/**
 * Whether the signed-in user passes the API's "Admin" policy.
 * `null` while unknown — callers should render nothing admin-related until it resolves.
 * This only hides UI; the API enforces the policy on every admin endpoint.
 */
export function useIsAdmin(): boolean | null {
  const { data: session, status } = useSession();
  const token = session?.accessToken;
  const [result, setResult] = useState<{ token: string; isAdmin: boolean } | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetchIsAdmin(token).then((isAdmin) => {
      if (active) setResult({ token, isAdmin });
    });
    return () => {
      active = false;
    };
  }, [token]);

  if (status === "loading") return null;
  if (!token) return false;
  return result?.token === token ? result.isAdmin : null;
}
