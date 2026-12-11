using Shortener.Domain.Entities;

namespace Shortener.Application.Interfaces;

public interface IApiKeyRepository
{
    Task<ApiKey?> GetByPrefixAsync(string keyPrefix, CancellationToken ct = default);
    Task<ApiKey?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken ct = default);
    Task<IReadOnlyList<ApiKey>> ListByTenantAsync(Guid tenantId, CancellationToken ct = default);
    Task InsertAsync(ApiKey apiKey, CancellationToken ct = default);
    Task UpdateAsync(ApiKey apiKey, CancellationToken ct = default);
    Task DeleteAsync(ApiKey apiKey, CancellationToken ct = default);

    /// <summary>
    /// Sets LastUsedAtUtc to <paramref name="now"/> unless it was already updated within
    /// <paramref name="minInterval"/> — a single conditional UPDATE, no entity load.
    /// </summary>
    Task TouchLastUsedAsync(Guid id, DateTimeOffset now, TimeSpan minInterval, CancellationToken ct = default);
}
