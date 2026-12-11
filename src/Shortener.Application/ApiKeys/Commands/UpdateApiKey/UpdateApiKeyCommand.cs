namespace Shortener.Application.ApiKeys.Commands.UpdateApiKey;

public sealed record UpdateApiKeyCommand(
    Guid ApiKeyId,
    Guid TenantId,
    string Name,
    IReadOnlyList<string> Scopes,
    DateTimeOffset? ExpiresAt,
    IReadOnlyList<string>? AllowedIps,
    int? RequestsPerMinute,
    int? RequestsPerDay,
    // False for tenant self-service: request limits are set by an admin and kept as they are.
    bool CanChangeRateLimits = true);
