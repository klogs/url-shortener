using Shortener.Domain.Entities;

namespace Shortener.Application.Interfaces;

public interface IApiKeyAuthenticator
{
    /// <summary>
    /// Resolves the ApiKey record for a raw key value.
    /// Returns null if the key is invalid, revoked, or expired.
    /// </summary>
    Task<ApiKey?> AuthenticateAsync(string rawKey, CancellationToken ct = default);

    /// <summary>
    /// Records that the key was used for an accepted request. Throttled (at most once a minute
    /// per key) and best-effort: failures are logged, never surfaced to the caller.
    /// </summary>
    Task RecordUsageAsync(ApiKey apiKey, CancellationToken ct = default);
}
