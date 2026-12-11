using Shortener.Application.Interfaces;

namespace Shortener.Application.ApiKeys.Queries.ListApiKeys;

public sealed class ListApiKeysHandler(IApiKeyRepository apiKeys)
{
    public async Task<IReadOnlyList<ApiKeyDto>> HandleAsync(ListApiKeysQuery query, CancellationToken ct = default)
    {
        var list = await apiKeys.ListByTenantAsync(query.TenantId, ct);
        return list.Select(ApiKeyDto.From).ToList();
    }
}
