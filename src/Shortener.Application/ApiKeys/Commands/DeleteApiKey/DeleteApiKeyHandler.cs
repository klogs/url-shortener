using Shortener.Application.Interfaces;

namespace Shortener.Application.ApiKeys.Commands.DeleteApiKey;

/// <summary>Permanently removes an API key. Unlike revoke, nothing is kept.</summary>
public sealed class DeleteApiKeyHandler(IApiKeyRepository apiKeys)
{
    public async Task HandleAsync(DeleteApiKeyCommand cmd, CancellationToken ct = default)
    {
        var key = await apiKeys.GetByIdAsync(cmd.ApiKeyId, cmd.TenantId, ct)
            ?? throw new InvalidOperationException("API key not found.");

        await apiKeys.DeleteAsync(key, ct);
    }
}
