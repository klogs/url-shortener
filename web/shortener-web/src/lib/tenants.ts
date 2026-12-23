import { listAllTenants, type TenantSummary } from "@/lib/api";

// GET /admin/tenants/{id} returns usage only — no name or status. The tenant
// list does carry them, so the list page remembers what it loaded and the
// detail page falls back to paging through the list when opened directly.

const known = new Map<string, TenantSummary>();

const PAGE_SIZE = 25;
const MAX_PAGES = 8;

export function rememberTenants(items: TenantSummary[]): void {
  for (const item of items) known.set(item.id, item);
}

/** Name/status of a tenant, or `null` if it is not within the first pages of the list. */
export async function findTenant(token: string, id: string): Promise<TenantSummary | null> {
  const cached = known.get(id);
  if (cached) return cached;

  let after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await listAllTenants(token, PAGE_SIZE, after);
    rememberTenants(result.items);
    const match = known.get(id);
    if (match) return match;
    if (!result.hasMore || result.items.length === 0) break;
    after = result.items[result.items.length - 1].id;
  }
  return null;
}
