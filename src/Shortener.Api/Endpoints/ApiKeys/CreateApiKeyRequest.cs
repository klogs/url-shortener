namespace Shortener.Api.Endpoints.ApiKeys;

public sealed record CreateApiKeyRequest(
    string Name,
    IReadOnlyList<string> Scopes,
    DateTimeOffset? ExpiresAt,
    IReadOnlyList<string>? AllowedIps = null,
    int? RequestsPerMinute = null,
    int? RequestsPerDay = null);
