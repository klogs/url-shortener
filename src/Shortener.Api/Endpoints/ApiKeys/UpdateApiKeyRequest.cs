namespace Shortener.Api.Endpoints.ApiKeys;

public sealed record UpdateApiKeyRequest(
    string Name,
    IReadOnlyList<string> Scopes,
    DateTimeOffset? ExpiresAt,
    IReadOnlyList<string>? AllowedIps,
    int? RequestsPerMinute,
    int? RequestsPerDay);
