using Microsoft.Extensions.Logging;
using StackExchange.Redis;
using Shortener.Application.Interfaces;

namespace Shortener.Infrastructure.ApiKeys;

/// <summary>
/// Fixed-window counters per API key: one per UTC minute, one per UTC day.
/// Both checks and increments run in a single Lua call, so a rejected request is not counted.
/// </summary>
internal sealed class RedisApiKeyRateLimiter(
    IConnectionMultiplexer redis,
    TimeProvider time,
    ILogger<RedisApiKeyRateLimiter> logger) : IApiKeyRateLimiter
{
    // KEYS[1] = minute key, KEYS[2] = day key
    // ARGV[1] = minute limit (0 = unlimited), ARGV[2] = day limit (0 = unlimited)
    // ARGV[3] = minute key ttl (ms), ARGV[4] = day key ttl (ms)
    // Returns { outcome, retryAfterMs } — 0 allowed, 1 minute exceeded, 2 day exceeded.
    private const string LuaScript = """
        local minLimit = tonumber(ARGV[1])
        local dayLimit = tonumber(ARGV[2])
        if minLimit > 0 then
          local m = tonumber(redis.call('GET', KEYS[1]) or '0')
          if m >= minLimit then return {1, redis.call('PTTL', KEYS[1])} end
        end
        if dayLimit > 0 then
          local d = tonumber(redis.call('GET', KEYS[2]) or '0')
          if d >= dayLimit then return {2, redis.call('PTTL', KEYS[2])} end
        end
        if minLimit > 0 then
          if redis.call('INCR', KEYS[1]) == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[3]) end
        end
        if dayLimit > 0 then
          if redis.call('INCR', KEYS[2]) == 1 then redis.call('PEXPIRE', KEYS[2], ARGV[4]) end
        end
        return {0, 0}
        """;

    public async Task<ApiKeyRateLimitResult> TryAcquireAsync(
        Guid apiKeyId,
        int? requestsPerMinute,
        int? requestsPerDay,
        CancellationToken ct = default)
    {
        if (requestsPerMinute is null && requestsPerDay is null)
        {
            return ApiKeyRateLimitResult.Allowed;
        }

        var now = time.GetUtcNow();
        var minuteStart = new DateTimeOffset(now.Year, now.Month, now.Day, now.Hour, now.Minute, 0, TimeSpan.Zero);
        var dayStart = new DateTimeOffset(now.Year, now.Month, now.Day, 0, 0, 0, TimeSpan.Zero);
        var minuteTtl = (minuteStart.AddMinutes(1) - now) + TimeSpan.FromSeconds(1);
        var dayTtl = (dayStart.AddDays(1) - now) + TimeSpan.FromSeconds(1);

        try
        {
            var db = redis.GetDatabase();
            var result = (RedisResult[]?)await db.ScriptEvaluateAsync(LuaScript,
                keys:
                [
                    (RedisKey)$"rl:apikey:{apiKeyId:N}:m:{minuteStart:yyyyMMddHHmm}",
                    (RedisKey)$"rl:apikey:{apiKeyId:N}:d:{dayStart:yyyyMMdd}",
                ],
                values:
                [
                    requestsPerMinute ?? 0,
                    requestsPerDay ?? 0,
                    (long)minuteTtl.TotalMilliseconds,
                    (long)dayTtl.TotalMilliseconds,
                ]);

            if (result is null || result.Length < 2)
            {
                return ApiKeyRateLimitResult.Allowed;
            }

            var outcome = (int)result[0];
            var retryMs = Math.Max(1000L, (long)result[1]);
            return outcome switch
            {
                1 => new ApiKeyRateLimitResult(ApiKeyRateLimitOutcome.MinuteLimitExceeded, TimeSpan.FromMilliseconds(retryMs)),
                2 => new ApiKeyRateLimitResult(ApiKeyRateLimitOutcome.DailyLimitExceeded, TimeSpan.FromMilliseconds(retryMs)),
                _ => ApiKeyRateLimitResult.Allowed,
            };
        }
        catch (Exception ex) when (ex is RedisException or RedisTimeoutException)
        {
            // Redis is not source-of-truth: fail open rather than block API traffic.
            logger.LogWarning(ex, "Redis API key rate-limit check failed for {ApiKeyId}; allowing request", apiKeyId);
            return ApiKeyRateLimitResult.Allowed;
        }
    }
}
