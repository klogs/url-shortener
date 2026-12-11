using Shortener.Application.Interfaces;
using Shortener.Domain.Entities;

namespace Shortener.Application.Tenants;

/// <summary>
/// Social sign-in users (Google / GitHub) have no tenant in the identity provider: each gets a
/// personal tenant on the Free plan, created the first time they call the API.
/// </summary>
public sealed class EnsurePersonalTenantHandler(ITenantRepository tenants, TimeProvider time)
{
    private const int MaxNameLength = 200;

    public async Task HandleAsync(Guid tenantId, string? displayName, CancellationToken ct = default)
    {
        if (await tenants.GetByIdAsync(tenantId, ct) is not null)
        {
            return;
        }

        var name = string.IsNullOrWhiteSpace(displayName) ? "Personal" : displayName.Trim();
        if (name.Length > MaxNameLength)
        {
            name = name[..MaxNameLength];
        }

        // Concurrent first requests from the same user are normal (the dashboard fires several);
        // the insert is a no-op for all but one of them.
        await tenants.InsertIfMissingAsync(Tenant.CreateWithId(tenantId, name, time.GetUtcNow()), ct);
    }
}
