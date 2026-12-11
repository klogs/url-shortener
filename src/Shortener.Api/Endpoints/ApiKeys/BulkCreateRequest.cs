namespace Shortener.Api.Endpoints.ApiKeys;

public sealed record BulkLinkItemRequest(string DestinationUrl, string? Alias, DateTimeOffset? ExpiresAt);

/// <param name="DomainId">The domain for every link; omitted → the tenant's default domain.</param>
public sealed record BulkCreateRequest(IReadOnlyList<BulkLinkItemRequest> Links, Guid? DomainId = null);
