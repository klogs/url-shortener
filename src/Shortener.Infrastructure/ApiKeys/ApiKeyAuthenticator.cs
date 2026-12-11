using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Logging;
using Shortener.Application.Interfaces;
using Shortener.Domain.Entities;

namespace Shortener.Infrastructure.ApiKeys;

internal sealed class ApiKeyAuthenticator(
    IApiKeyRepository apiKeys,
    TimeProvider time,
    ILogger<ApiKeyAuthenticator> logger) : IApiKeyAuthenticator
{
    private const int PrefixLength = 8;

    // Avoid a DB write on every API call; minute precision is enough for "last used".
    private static readonly TimeSpan UsageWriteInterval = TimeSpan.FromMinutes(1);

    public async Task<ApiKey?> AuthenticateAsync(string rawKey, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawKey) || rawKey.Length < PrefixLength)
        {
            return null;
        }

        var prefix = rawKey[..PrefixLength];
        var apiKey = await apiKeys.GetByPrefixAsync(prefix, ct);

        if (apiKey is null || apiKey.IsRevoked || apiKey.IsExpired(time.GetUtcNow()))
        {
            return null;
        }

        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(rawKey)));
        if (!hash.Equals(apiKey.KeyHash, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        return apiKey;
    }

    public async Task RecordUsageAsync(ApiKey apiKey, CancellationToken ct = default)
    {
        var now = time.GetUtcNow();
        if (apiKey.LastUsedAtUtc is { } last && now - last < UsageWriteInterval)
        {
            return;
        }

        try
        {
            await apiKeys.TouchLastUsedAsync(apiKey.Id, now, UsageWriteInterval, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Failed to record usage for API key {ApiKeyId}", apiKey.Id);
        }
    }
}
