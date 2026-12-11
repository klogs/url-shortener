using System.Net;
using Shortener.Domain.Entities;

namespace Shortener.UnitTests.ApiKeys;

public sealed class ApiKeyRestrictionTests
{
    private static ApiKey NewKey()
        => ApiKey.Create(Guid.NewGuid(), "test", "abcdefgh", new string('A', 64), "links:write", null, DateTimeOffset.UtcNow);

    [Fact]
    public void NoAllowlist_AllowsAnyIp()
    {
        var key = NewKey();
        key.SetRestrictions(null, null, null);

        Assert.True(key.IsIpAllowed(IPAddress.Parse("198.51.100.1")));
        Assert.True(key.IsIpAllowed(null));
        Assert.Empty(key.GetAllowedIps());
    }

    [Fact]
    public void Allowlist_NormalizesSingleIpsAndCidrs()
    {
        var key = NewKey();
        key.SetRestrictions(["203.0.113.7, 10.0.0.0/8", "203.0.113.7", "2001:db8::/32"], null, null);

        Assert.Equal(["203.0.113.7/32", "10.0.0.0/8", "2001:db8::/32"], key.GetAllowedIps());
    }

    [Theory]
    [InlineData("203.0.113.7", true)]
    [InlineData("203.0.113.8", false)]
    [InlineData("10.42.1.9", true)]
    [InlineData("::ffff:10.1.2.3", true)]
    [InlineData("2001:db8::1", true)]
    [InlineData("2001:db9::1", false)]
    public void Allowlist_MatchesAddresses(string ip, bool expected)
    {
        var key = NewKey();
        key.SetRestrictions(["203.0.113.7", "10.0.0.0/8", "2001:db8::/32"], null, null);

        Assert.Equal(expected, key.IsIpAllowed(IPAddress.Parse(ip)));
    }

    [Fact]
    public void Allowlist_RejectsMissingRemoteAddress()
    {
        var key = NewKey();
        key.SetRestrictions(["203.0.113.7"], null, null);

        Assert.False(key.IsIpAllowed(null));
    }

    [Theory]
    [InlineData("not-an-ip")]
    [InlineData("10.0.0.0/99")]
    public void InvalidEntries_Throw(string entry)
        => Assert.Throws<ArgumentException>(() => NewKey().SetRestrictions([entry], null, null));

    [Theory]
    [InlineData(0, null)]
    [InlineData(null, -5)]
    public void NonPositiveLimits_Throw(int? perMinute, int? perDay)
        => Assert.Throws<ArgumentException>(() => NewKey().SetRestrictions(null, perMinute, perDay));

    [Fact]
    public void Limits_AreStored()
    {
        var key = NewKey();
        key.SetRestrictions([], 60, 10_000);

        Assert.Equal(60, key.RequestsPerMinute);
        Assert.Equal(10_000, key.RequestsPerDay);
        Assert.Null(key.AllowedIps);
    }
}
