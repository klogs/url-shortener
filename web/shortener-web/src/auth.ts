import NextAuth from "next-auth";
import type { DefaultSession } from "next-auth";
import type { Provider } from "next-auth/providers";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import {
  isSocialProvider,
  isSocialSignInConfigured,
  mintSocialAccessToken,
  socialUserId,
  type SocialProvider,
} from "@/lib/socialToken";

const ISSUER = process.env.AUTH_ISSUER ?? "https://idp.klogs.io";
const CLIENT_ID = process.env.AUTH_CLIENT_ID ?? "klogs.web";
const CLIENT_SECRET = process.env.AUTH_CLIENT_SECRET ?? "";
// offline_access is what makes the IdP hand back a refresh token; override if
// your provider names it differently.
const SCOPE = process.env.AUTH_SCOPE ?? "openid profile email offline_access";

/** Refresh slightly early so a request never races the actual expiry. */
const EXPIRY_SKEW_SECONDS = 30;

export type SessionError = "RefreshTokenError";

/** "klogs" for the Klogs identity provider, or a social provider. */
export type SignInProvider = "klogs" | SocialProvider;

declare module "next-auth" {
  interface Session extends DefaultSession {
    accessToken?: string;
    error?: SessionError;
    provider?: SignInProvider;
  }
}

/**
 * Fields we stash on the JWT. Augmenting `next-auth/jwt` does not resolve under
 * next-auth v5 beta, so the callback casts to this instead.
 */
interface TokenExtras {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  error?: SessionError;
  provider?: SignInProvider;
  /** Social sign-ins only: stable user/tenant id used as `sub` of the minted API token. */
  socialUserId?: string;
}

/**
 * Google / GitHub sign-in is offered only when that provider's credentials are set and the
 * API token secret shared with the Shortener API is configured — without it the API would
 * reject every call from those users.
 */
function socialProviders(): Provider[] {
  if (!isSocialSignInConfigured()) return [];
  const providers: Provider[] = [];
  if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
    providers.push(
      Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET })
    );
  }
  if (process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET) {
    providers.push(
      GitHub({ clientId: process.env.AUTH_GITHUB_ID, clientSecret: process.env.AUTH_GITHUB_SECRET })
    );
  }
  return providers;
}

/** Which social sign-in buttons the login page should show. */
export function enabledSocialProviders(): SocialProvider[] {
  return socialProviders()
    .map((p) => (typeof p === "function" ? p().id : p.id))
    .filter(isSocialProvider);
}

/** Cached OIDC discovery — the token endpoint is needed for refresh. */
let discovery: Promise<string> | null = null;

function getTokenEndpoint(): Promise<string> {
  discovery ??= fetch(`${ISSUER.replace(/\/$/, "")}/.well-known/openid-configuration`)
    .then((res) => {
      if (!res.ok) throw new Error(`OIDC discovery failed (${res.status})`);
      return res.json() as Promise<{ token_endpoint: string }>;
    })
    .then((config) => config.token_endpoint)
    .catch((err) => {
      discovery = null; // allow a retry on the next request
      throw err;
    });
  return discovery;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers: [
    {
      id: "klogs",
      name: "Klogs",
      type: "oidc",
      issuer: ISSUER,
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      authorization: {
        params: {
          scope: SCOPE,
          response_type: "code",
        },
      },
    },
    ...socialProviders(),
  ],
  callbacks: {
    async jwt({ token, account }) {
      const t = token as typeof token & TokenExtras;

      // Initial social sign-in: the API cannot use Google/GitHub tokens — mint our own.
      if (account && isSocialProvider(account.provider)) {
        const userId = socialUserId(account.provider, account.providerAccountId);
        const minted = await mintSocialAccessToken({
          provider: account.provider,
          userId,
          email: token.email,
          name: token.name,
        });
        t.provider = account.provider;
        t.socialUserId = userId;
        t.accessToken = minted.accessToken;
        t.expiresAt = minted.expiresAt;
        t.refreshToken = undefined;
        t.error = undefined;
        return t;
      }

      // Initial Klogs sign-in: capture the whole token set.
      if (account) {
        t.provider = "klogs";
        t.accessToken = account.access_token;
        t.refreshToken = account.refresh_token;
        t.expiresAt =
          account.expires_at ?? Math.floor(Date.now() / 1000) + Number(account.expires_in ?? 3600);
        t.error = undefined;
        return t;
      }

      // Still valid — nothing to do.
      if (t.expiresAt && Date.now() < (t.expiresAt - EXPIRY_SKEW_SECONDS) * 1000) {
        return t;
      }

      // Social session: the API token is ours, so just mint a fresh one.
      if (isSocialProvider(t.provider) && t.socialUserId) {
        try {
          const minted = await mintSocialAccessToken({
            provider: t.provider,
            userId: t.socialUserId,
            email: t.email,
            name: t.name,
          });
          return { ...t, accessToken: minted.accessToken, expiresAt: minted.expiresAt, error: undefined };
        } catch {
          return { ...t, accessToken: undefined, error: "RefreshTokenError" as const };
        }
      }

      // Expired and nothing to refresh with: the session is dead.
      if (!t.refreshToken) {
        return { ...t, accessToken: undefined, error: "RefreshTokenError" as const };
      }

      try {
        const endpoint = await getTokenEndpoint();
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "refresh_token",
            refresh_token: t.refreshToken,
            client_id: CLIENT_ID,
            ...(CLIENT_SECRET ? { client_secret: CLIENT_SECRET } : {}),
          }),
        });

        const data = (await res.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
          error?: string;
        };

        if (!res.ok || !data.access_token) {
          throw new Error(data.error ?? `Token refresh failed (${res.status})`);
        }

        return {
          ...t,
          accessToken: data.access_token,
          // Refresh tokens are often single-use — keep the rotated one.
          refreshToken: data.refresh_token ?? t.refreshToken,
          expiresAt: Math.floor(Date.now() / 1000) + Number(data.expires_in ?? 3600),
          error: undefined,
        };
      } catch {
        return { ...t, accessToken: undefined, error: "RefreshTokenError" as const };
      }
    },

    async session({ session, token }) {
      const t = token as typeof token & TokenExtras;
      session.accessToken = t.accessToken;
      session.error = t.error;
      session.provider = t.provider ?? "klogs";
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
});
