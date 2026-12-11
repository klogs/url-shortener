using Shortener.Application.ApiKeys.Queries.ListApiKeys;
using Shortener.Application.Interfaces;

namespace Shortener.Application.ApiKeys.Commands.UpdateApiKey;

public sealed class UpdateApiKeyHandler(IApiKeyRepository apiKeys)
{
    public async Task<ApiKeyDto> HandleAsync(UpdateApiKeyCommand cmd, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(cmd.Name);

        if (cmd.Scopes.Count == 0)
        {
            throw new ArgumentException("At least one scope is required.");
        }

        var key = await apiKeys.GetByIdAsync(cmd.ApiKeyId, cmd.TenantId, ct)
            ?? throw new InvalidOperationException("API key not found.");

        key.Update(cmd.Name, string.Join(' ', cmd.Scopes), cmd.ExpiresAt);
        key.SetRestrictions(
            cmd.AllowedIps,
            cmd.CanChangeRateLimits ? cmd.RequestsPerMinute : key.RequestsPerMinute,
            cmd.CanChangeRateLimits ? cmd.RequestsPerDay : key.RequestsPerDay);

        await apiKeys.UpdateAsync(key, ct);
        return ApiKeyDto.From(key);
    }
}
