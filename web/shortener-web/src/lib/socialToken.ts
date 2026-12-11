// Server-side only: reads AUTH_SOCIAL_TOKEN_SECRET.
import { createHash } from "node:crypto";
import { SignJWT } from "jose";

/**
 * Google and GitHub do not issue tokens the Shortener API can validate, so after a social
 * sign-in this server mints its own short-lived HS256 access token for the API.
 * The API accepts it when its Auth:SocialTokenSecret / SocialTokenIssuer / SocialTokenAudience
 * match the values here.
 */

export const SOCIAL_PROVIDERS = ["google", "github"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export function isSocialProvider(value: unknown): value is SocialProvider {
  return typeof value === "string" && (SOCIAL_PROVIDERS as readonly string[]).includes(value);
}

const SECRET = process.env.AUTH_SOCIAL_TOKEN_SECRET ?? "";
const ISSUER = process.env.AUTH_SOCIAL_TOKEN_ISSUER ?? "https://klo.gs";
const AUDIENCE = process.env.AUTH_SOCIAL_TOKEN_AUDIENCE ?? "shortener-api";
const LIFETIME_SECONDS = 60 * 60;

/** Fixed namespace so the same Google/GitHub account always maps to the same user/tenant id. */
const USER_ID_NAMESPACE = "6f1b3c2e-8d4a-5b7e-9c1f-2a3d4e5f6a7b";

/** RFC 4122 version-5 (SHA-1, name-based) UUID. */
function uuidV5(name: string, namespace: string): string {
  const ns = Buffer.from(namespace.replace(/-/g, ""), "hex");
  const hash = createHash("sha1").update(ns).update(name, "utf8").digest();
  const bytes = hash.subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Stable user id (also the personal tenant id) for a social account. */
export function socialUserId(provider: SocialProvider, providerAccountId: string): string {
  return uuidV5(`${provider}:${providerAccountId}`, USER_ID_NAMESPACE);
}

export function isSocialSignInConfigured(): boolean {
  return Buffer.byteLength(SECRET, "utf8") >= 32;
}

export interface SocialIdentity {
  provider: SocialProvider;
  userId: string;
  email?: string | null;
  name?: string | null;
}

export async function mintSocialAccessToken(
  identity: SocialIdentity
): Promise<{ accessToken: string; expiresAt: number }> {
  if (!isSocialSignInConfigured()) {
    throw new Error("AUTH_SOCIAL_TOKEN_SECRET must be set (at least 32 bytes) for Google/GitHub sign-in.");
  }

  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + LIFETIME_SECONDS;

  const claims: Record<string, string> = {
    // Personal tenant: one per social account.
    tenant: identity.userId,
    idp: identity.provider,
  };
  if (identity.email) claims.email = identity.email;
  if (identity.name) claims.name = identity.name;

  const accessToken = await new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(identity.userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .sign(new TextEncoder().encode(SECRET));

  return { accessToken, expiresAt };
}
