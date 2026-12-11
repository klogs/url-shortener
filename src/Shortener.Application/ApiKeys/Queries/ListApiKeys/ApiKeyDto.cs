namespace Shortener.Application.ApiKeys.Queries.ListApiKeys;

public sealed record ApiKeyDto(
    Guid Id,
    string Name,
    string KeyPrefix,
    IReadOnlyList<string> Scopes,
    bool IsRevoked,
    DateTimeOffset? ExpiresAt,
    DateTimeOffset? LastUsedAtUtc,
    DateTimeOffset CreatedAtUtc,
    IReadOnlyList<string> AllowedIps,
    int? RequestsPerMinute,
    int? RequestsPerDay)
{
    public static ApiKeyDto From(Domain.Entities.ApiKey k) => new(
        k.Id,
        k.Name,
        k.KeyPrefix,
        k.Scopes.Split(' ', StringSplitOptions.RemoveEmptyEntries),
        k.IsRevoked,
        k.ExpiresAt,
        k.LastUsedAtUtc,
        k.CreatedAtUtc,
        k.GetAllowedIps(),
        k.RequestsPerMinute,
        k.RequestsPerDay);
}
