using Shortener.Domain.ValueObjects;

namespace Shortener.UnitTests.ApiKeys;

public sealed class ApiKeyScopesTests
{
    [Fact]
    public void Normalize_AcceptsEveryKnownScope()
    {
        var result = ApiKeyScopes.Normalize(["links:write", "webhooks", "domains", "usage", "analytics"]);

        Assert.Equal(ApiKeyScopes.All, result);
    }

    [Fact]
    public void Normalize_CanonicalisesCaseAndRemovesDuplicates()
    {
        var result = ApiKeyScopes.Normalize(["Domains", " domains ", "USAGE"]);

        Assert.Equal(["domains", "usage"], result);
    }

    [Fact]
    public void Normalize_RejectsUnknownScope()
    {
        var ex = Assert.Throws<ArgumentException>(() => ApiKeyScopes.Normalize(["links:write", "admin"]));

        Assert.Contains("admin", ex.Message);
    }

    [Fact]
    public void Normalize_RejectsEmptyList()
    {
        Assert.Throws<ArgumentException>(() => ApiKeyScopes.Normalize([]));
    }
}
