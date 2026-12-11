const BASE = process.env.BACKEND_API_URL ?? "";

// ── Types ────────────────────────────────────────────────────────────────────

export interface CreateLinkResult {
  id: string;
  shortCode: string;
  shortUrl: string;
  destinationUrl: string;
  status: string;
  expiresAt: string | null;
}

export interface LinkSummary {
  id: string;
  shortCode: string;
  destinationUrl: string;
  title: string | null;
  status: string;
  createdAtUtc: string;
  expiresAt: string | null;
  clickCountSnapshot: number;
  isAbTest: boolean;
  hasGeoRoutes: boolean;
}

export interface LinkDetail extends LinkSummary {
  description: string | null;
  redirectType: number;
  updatedAtUtc: string | null;
  domainId: string;
  lastAccessedAt: string | null;
  clickCountSnapshot: number;
}

export interface LinksResult {
  items: LinkSummary[];
  nextCursor: string | null;
}

export interface DomainSummary {
  id: string;
  host: string;
  isDefault: boolean;
  isVerified: boolean;
  createdAtUtc: string;
}

export interface VariantDto {
  id: string;
  linkId: string;
  label: string;
  destinationUrl: string;
  weight: number;
  createdAtUtc: string;
}

export interface GeoRouteDto {
  id: string;
  linkId: string;
  countryCode: string;
  destinationUrl: string;
  createdAtUtc: string;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Fired on the window whenever an authenticated request comes back 401.
 * SessionGuard listens for it and sends the user back through sign-in.
 */
export const AUTH_UNAUTHORIZED_EVENT = "klogs:auth-unauthorized";

/** Thrown by apiFetch callers so pages can tell "expired" from "broken". */
export class UnauthorizedError extends Error {
  constructor(message = "Your session has expired.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

async function apiFetch(
  path: string,
  token: string | undefined,
  init?: RequestInit
): Promise<Response> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(init?.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}${path}`, { ...init, headers });

  // A 401 means the token is dead regardless of what the session cookie says.
  // Announce it so the app can re-authenticate instead of rendering empty pages.
  if (res.status === 401 && typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    throw new UnauthorizedError();
  }

  return res;
}

// ── Public ───────────────────────────────────────────────────────────────────

/**
 * Shortens a URL. Signed in (pass the session's access token), the link is created for the
 * user's own tenant; otherwise it is an anonymous, expiring link.
 */
export async function createPublicLink(
  destinationUrl: string,
  captchaToken?: string,
  accessToken?: string
): Promise<CreateLinkResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;

  const res = await fetch(`${BASE}/api/v1/public/links`, {
    method: "POST",
    headers,
    body: JSON.stringify({ destinationUrl, captchaToken }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { detail?: string }).detail ?? `Request failed (${res.status})`
    );
  }

  return res.json() as Promise<CreateLinkResult>;
}

export interface TenantStats {
  totalLinks: number;
  activeLinks: number;
  clicksToday: number;
}

// ── Authenticated: stats ─────────────────────────────────────────────────────

export async function getTenantStats(token: string): Promise<TenantStats> {
  const res = await apiFetch("/api/v1/links/stats", token);
  if (!res.ok) throw new Error(`Failed to load stats (${res.status})`);
  return res.json() as Promise<TenantStats>;
}

// ── Authenticated: links ─────────────────────────────────────────────────────

export async function listLinks(
  token: string,
  pageSize = 20,
  after?: string
): Promise<LinksResult> {
  const params = new URLSearchParams({ pageSize: String(pageSize) });
  if (after) params.set("after", after);
  const res = await apiFetch(`/api/v1/links?${params}`, token);
  if (!res.ok) throw new Error(`Failed to load links (${res.status})`);
  return res.json() as Promise<LinksResult>;
}

export async function getLink(
  token: string,
  id: string
): Promise<LinkDetail | null> {
  const res = await apiFetch(`/api/v1/links/${id}`, token);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to load link (${res.status})`);
  return res.json() as Promise<LinkDetail>;
}

export async function updateLink(
  token: string,
  id: string,
  body: { destinationUrl?: string; title?: string; expiresAt?: string | null; redirectType?: number }
): Promise<void> {
  const res = await apiFetch(`/api/v1/links/${id}`, token, {
    method: "PUT",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail ?? `Update failed (${res.status})`);
  }
}

export async function deleteLink(token: string, id: string): Promise<void> {
  const res = await apiFetch(`/api/v1/links/${id}`, token, { method: "DELETE" });
  if (!res.ok) throw new Error(`Delete failed (${res.status})`);
}

// ── Authenticated: domains ────────────────────────────────────────────────────

export async function listDomains(token: string): Promise<DomainSummary[]> {
  const res = await apiFetch("/api/v1/domains", token);
  if (!res.ok) throw new Error(`Failed to load domains (${res.status})`);
  return res.json() as Promise<DomainSummary[]>;
}

export async function setDefaultDomain(token: string, domainId: string): Promise<void> {
  const res = await apiFetch(`/api/v1/domains/${domainId}/set-default`, token, { method: "POST" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail ?? `Failed (${res.status})`);
  }
}

// ── Authenticated: variants ───────────────────────────────────────────────────

export async function listVariants(
  token: string,
  linkId: string
): Promise<VariantDto[]> {
  const res = await apiFetch(`/api/v1/links/${linkId}/variants`, token);
  if (!res.ok) throw new Error(`Failed to load variants (${res.status})`);
  return res.json() as Promise<VariantDto[]>;
}

export async function createVariant(
  token: string,
  linkId: string,
  body: { label: string; destinationUrl: string; weight: number }
): Promise<VariantDto> {
  const res = await apiFetch(`/api/v1/links/${linkId}/variants`, token, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail ?? `Failed to create variant (${res.status})`);
  }
  return res.json() as Promise<VariantDto>;
}

export async function deleteVariant(
  token: string,
  linkId: string,
  variantId: string
): Promise<void> {
  const res = await apiFetch(`/api/v1/links/${linkId}/variants/${variantId}`, token, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(`Failed to delete variant (${res.status})`);
}

// ── Authenticated: geo routes ─────────────────────────────────────────────────

export async function listGeoRoutes(
  token: string,
  linkId: string
): Promise<GeoRouteDto[]> {
  const res = await apiFetch(`/api/v1/links/${linkId}/geo-routes`, token);
  if (!res.ok) throw new Error(`Failed to load geo routes (${res.status})`);
  return res.json() as Promise<GeoRouteDto[]>;
}

export async function createGeoRoute(
  token: string,
  linkId: string,
  body: { countryCode: string; destinationUrl: string }
): Promise<GeoRouteDto> {
  const res = await apiFetch(`/api/v1/links/${linkId}/geo-routes`, token, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail ?? `Failed to create geo route (${res.status})`);
  }
  return res.json() as Promise<GeoRouteDto>;
}

export async function deleteGeoRoute(
  token: string,
  linkId: string,
  routeId: string
): Promise<void> {
  const res = await apiFetch(`/api/v1/links/${linkId}/geo-routes/${routeId}`, token, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(`Failed to delete geo route (${res.status})`);
}

// ── Authenticated: webhook deliveries ────────────────────────────────────────

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  eventType: string;
  status: string;
  attemptCount: number;
  lastHttpStatus: number | null;
  lastResponseBody: string | null;
  deliveredAt: string | null;
  nextAttemptAt: string | null;
  createdAtUtc: string;
}

export async function listWebhookDeliveries(
  token: string,
  webhookId: string,
  pageSize = 20
): Promise<WebhookDelivery[]> {
  const res = await apiFetch(
    `/api/v1/webhooks/${webhookId}/deliveries?pageSize=${pageSize}`,
    token
  );
  if (!res.ok) throw new Error(`Failed to load deliveries (${res.status})`);
  return res.json() as Promise<WebhookDelivery[]>;
}

// ── Authenticated: billing / usage ───────────────────────────────────────────

export interface PlanLimits {
  maxLinks: number;
  maxCustomDomains: number;
  analyticsDays: number;
}

export interface TenantUsage {
  linkCount: number;
  customDomainCount: number;
  plan: number;
  limits: PlanLimits;
}

export async function getTenantUsage(token: string): Promise<TenantUsage> {
  const res = await apiFetch("/api/v1/tenants/me/usage", token);
  if (!res.ok) throw new Error(`Failed to load usage (${res.status})`);
  return res.json() as Promise<TenantUsage>;
}

// ── Admin ─────────────────────────────────────────────────────────────────────

export interface SystemStats {
  totalTenants: number;
  totalLinks: number;
}

export interface TenantSummary {
  id: string;
  name: string;
  plan: number;
  isActive: boolean;
  createdAtUtc: string;
}

export interface ListTenantsResult {
  items: TenantSummary[];
  hasMore: boolean;
}

export async function getSystemStats(token: string): Promise<SystemStats> {
  const res = await apiFetch("/api/v1/admin/stats", token);
  if (!res.ok) throw new Error(`Failed to load system stats (${res.status})`);
  return res.json() as Promise<SystemStats>;
}

export async function listAllTenants(
  token: string,
  pageSize = 25,
  after?: string
): Promise<ListTenantsResult> {
  const params = new URLSearchParams({ pageSize: String(pageSize) });
  if (after) {
    params.set("after", after);
  }
  const res = await apiFetch(`/api/v1/admin/tenants?${params}`, token);
  if (!res.ok) throw new Error(`Failed to load tenants (${res.status})`);
  return res.json() as Promise<ListTenantsResult>;
}

export async function getAdminTenantUsage(token: string, tenantId: string): Promise<TenantUsage> {
  const res = await apiFetch(`/api/v1/admin/tenants/${tenantId}`, token);
  if (!res.ok) throw new Error(`Failed to load tenant usage (${res.status})`);
  return res.json() as Promise<TenantUsage>;
}

export async function changeTenantPlan(
  token: string,
  tenantId: string,
  plan: number
): Promise<void> {
  const res = await apiFetch(`/api/v1/admin/tenants/${tenantId}/plan`, token, {
    method: "PUT",
    body: JSON.stringify({ plan }),
  });
  if (!res.ok) throw new Error(`Failed to change plan (${res.status})`);
}

// ── Authenticated: current user ───────────────────────────────────────────────

export interface Me {
  isAdmin: boolean;
}

export async function getMe(token: string): Promise<Me> {
  const res = await apiFetch("/api/v1/me", token);
  if (!res.ok) throw new Error(`Failed to load current user (${res.status})`);
  return res.json() as Promise<Me>;
}

// ── Admin: tenant API keys ────────────────────────────────────────────────────

export const API_KEY_SCOPES = ["links:write", "webhooks", "domains", "usage", "analytics"] as const;

/** What each API key scope unlocks — shown next to the checkboxes. */
export const API_KEY_SCOPE_DESCRIPTIONS: Record<string, string> = {
  "links:write": "Bulk link creation",
  webhooks: "Manage webhooks",
  domains: "Manage custom domains",
  usage: "Read plan usage",
  analytics: "Read link analytics",
};

export interface ApiKeyDto {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  isRevoked: boolean;
  expiresAt: string | null;
  lastUsedAtUtc: string | null;
  createdAtUtc: string;
  allowedIps: string[];
  requestsPerMinute: number | null;
  requestsPerDay: number | null;
}

export interface ApiKeyInput {
  name: string;
  scopes: string[];
  expiresAt: string | null;
  allowedIps: string[];
  requestsPerMinute: number | null;
  requestsPerDay: number | null;
}

export interface CreatedApiKey extends Omit<ApiKeyDto, "isRevoked" | "lastUsedAtUtc"> {
  rawKey: string;
}

async function problemMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: string; title?: string };
    return body.detail ?? body.title ?? `${fallback} (${res.status})`;
  } catch {
    return `${fallback} (${res.status})`;
  }
}

// Tenant self-service: the tenant is resolved from the token server-side.
export async function listMyApiKeys(token: string): Promise<ApiKeyDto[]> {
  const res = await apiFetch("/api/v1/api-keys", token);
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to load API keys"));
  return res.json() as Promise<ApiKeyDto[]>;
}

export async function createMyApiKey(token: string, input: ApiKeyInput): Promise<CreatedApiKey> {
  const res = await apiFetch("/api/v1/api-keys", token, {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to create API key"));
  return res.json() as Promise<CreatedApiKey>;
}

export async function updateMyApiKey(
  token: string,
  keyId: string,
  input: ApiKeyInput
): Promise<ApiKeyDto> {
  const res = await apiFetch(`/api/v1/api-keys/${keyId}`, token, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to update API key"));
  return res.json() as Promise<ApiKeyDto>;
}

export async function revokeMyApiKey(token: string, keyId: string): Promise<void> {
  const res = await apiFetch(`/api/v1/api-keys/${keyId}/revoke`, token, { method: "POST" });
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to revoke API key"));
}

/** Permanently deletes the key — it cannot be restored. */
export async function deleteMyApiKey(token: string, keyId: string): Promise<void> {
  const res = await apiFetch(`/api/v1/api-keys/${keyId}`, token, { method: "DELETE" });
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to delete API key"));
}

export async function listTenantApiKeys(token: string, tenantId: string): Promise<ApiKeyDto[]> {
  const res = await apiFetch(`/api/v1/admin/tenants/${tenantId}/api-keys`, token);
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to load API keys"));
  return res.json() as Promise<ApiKeyDto[]>;
}

export async function createTenantApiKey(
  token: string,
  tenantId: string,
  input: ApiKeyInput
): Promise<CreatedApiKey> {
  const res = await apiFetch(`/api/v1/admin/tenants/${tenantId}/api-keys`, token, {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to create API key"));
  return res.json() as Promise<CreatedApiKey>;
}

export async function updateTenantApiKey(
  token: string,
  tenantId: string,
  keyId: string,
  input: ApiKeyInput
): Promise<ApiKeyDto> {
  const res = await apiFetch(`/api/v1/admin/tenants/${tenantId}/api-keys/${keyId}`, token, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to update API key"));
  return res.json() as Promise<ApiKeyDto>;
}

export async function revokeTenantApiKey(
  token: string,
  tenantId: string,
  keyId: string
): Promise<void> {
  const res = await apiFetch(`/api/v1/admin/tenants/${tenantId}/api-keys/${keyId}/revoke`, token, {
    method: "POST",
  });
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to revoke API key"));
}

/** Permanently deletes a tenant's key — it cannot be restored. */
export async function deleteTenantApiKey(
  token: string,
  tenantId: string,
  keyId: string
): Promise<void> {
  const res = await apiFetch(`/api/v1/admin/tenants/${tenantId}/api-keys/${keyId}`, token, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(await problemMessage(res, "Failed to delete API key"));
}

// ── Authenticated: analytics ──────────────────────────────────────────────────

export interface DailyPoint {
  date: string;
  count: number;
}

export interface BreakdownItem {
  label: string;
  count: number;
}

export interface LinkAnalytics {
  total: number;
  days: number;
  series: DailyPoint[];
  countries: BreakdownItem[];
  browsers: BreakdownItem[];
}

export async function getLinkAnalytics(
  token: string,
  linkId: string,
  days = 30
): Promise<LinkAnalytics> {
  const res = await apiFetch(`/api/v1/links/${linkId}/analytics?days=${days}`, token);
  if (!res.ok) throw new Error(`Failed to load analytics (${res.status})`);
  return res.json() as Promise<LinkAnalytics>;
}
