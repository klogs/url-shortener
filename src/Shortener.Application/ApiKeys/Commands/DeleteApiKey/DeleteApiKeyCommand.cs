namespace Shortener.Application.ApiKeys.Commands.DeleteApiKey;

public sealed record DeleteApiKeyCommand(Guid ApiKeyId, Guid TenantId);
