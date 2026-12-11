namespace Shortener.Application.Interfaces;

public enum ApiKeyRateLimitOutcome
{
    Allowed,
    MinuteLimitExceeded,
    DailyLimitExceeded,
}

public sealed record ApiKeyRateLimitResult(ApiKeyRateLimitOutcome Outcome, TimeSpan? RetryAfter)
{
    public static readonly ApiKeyRateLimitResult Allowed = new(ApiKeyRateLimitOutcome.Allowed, null);
    public bool IsAllowed => Outcome == ApiKeyRateLimitOutcome.Allowed;
}

public interface IApiKeyRateLimiter
{
    /// <summary>
    /// Counts one request against the key's per-minute and per-day limits.
    /// Null limits are unlimited. Fails open when the backing store is unavailable.
    /// </summary>
    Task<ApiKeyRateLimitResult> TryAcquireAsync(
        Guid apiKeyId,
        int? requestsPerMinute,
        int? requestsPerDay,
        CancellationToken ct = default);
}
