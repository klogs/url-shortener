using System.Net;

namespace Shortener.Domain.Entities;

public sealed class ApiKey
{
    private ApiKey() { }

    public Guid Id { get; private set; }
    public Guid TenantId { get; private set; }
    public string Name { get; private set; } = default!;

    // First 8 chars of the raw key stored plaintext — used to look up the hash quickly.
    public string KeyPrefix { get; private set; } = default!;
    // SHA-256 of the full raw key — never store the raw key.
    public string KeyHash { get; private set; } = default!;

    // Space-separated scope tokens e.g. "links:read links:write".
    public string Scopes { get; private set; } = default!;

    public DateTimeOffset? ExpiresAt { get; private set; }
    public bool IsRevoked { get; private set; }
    public DateTimeOffset? LastUsedAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    // ── Restrictions ─────────────────────────────────────────────────────────
    // Space-separated IPs and/or CIDR ranges ("203.0.113.7 10.0.0.0/8"). Null = any IP.
    public string? AllowedIps { get; private set; }
    // Max requests per rolling minute / UTC day. Null = unlimited.
    public int? RequestsPerMinute { get; private set; }
    public int? RequestsPerDay { get; private set; }

    public const int MaxAllowedIpEntries = 50;

    public static ApiKey Create(
        Guid tenantId,
        string name,
        string keyPrefix,
        string keyHash,
        string scopes,
        DateTimeOffset? expiresAt,
        DateTimeOffset now)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(name);
        ArgumentException.ThrowIfNullOrWhiteSpace(keyPrefix);
        ArgumentException.ThrowIfNullOrWhiteSpace(keyHash);
        ArgumentException.ThrowIfNullOrWhiteSpace(scopes);

        return new ApiKey
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Name = name.Trim(),
            KeyPrefix = keyPrefix,
            KeyHash = keyHash,
            Scopes = scopes,
            ExpiresAt = expiresAt,
            IsRevoked = false,
            CreatedAtUtc = now,
        };
    }

    public void Revoke() => IsRevoked = true;

    public void Update(string name, string scopes, DateTimeOffset? expiresAt)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(name);
        ArgumentException.ThrowIfNullOrWhiteSpace(scopes);
        Name = name.Trim();
        Scopes = scopes;
        ExpiresAt = expiresAt;
    }

    public void SetRestrictions(IEnumerable<string>? allowedIps, int? requestsPerMinute, int? requestsPerDay)
    {
        if (requestsPerMinute is <= 0)
        {
            throw new ArgumentException("Requests per minute must be greater than zero.", nameof(requestsPerMinute));
        }

        if (requestsPerDay is <= 0)
        {
            throw new ArgumentException("Requests per day must be greater than zero.", nameof(requestsPerDay));
        }

        AllowedIps = NormalizeAllowedIps(allowedIps);
        RequestsPerMinute = requestsPerMinute;
        RequestsPerDay = requestsPerDay;
    }

    public IReadOnlyList<string> GetAllowedIps()
        => AllowedIps?.Split(' ', StringSplitOptions.RemoveEmptyEntries) ?? [];

    /// <summary>True when no IP restriction is configured or the address matches an entry.</summary>
    public bool IsIpAllowed(IPAddress? address)
    {
        var entries = GetAllowedIps();
        if (entries.Count == 0)
        {
            return true;
        }

        if (address is null)
        {
            return false;
        }

        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        foreach (var entry in entries)
        {
            if (IPNetwork.TryParse(entry, out var network) && network.Contains(address))
            {
                return true;
            }
        }

        return false;
    }

    private static string? NormalizeAllowedIps(IEnumerable<string>? allowedIps)
    {
        if (allowedIps is null)
        {
            return null;
        }

        var normalized = new List<string>();
        foreach (var raw in allowedIps.SelectMany(e => e.Split([' ', ',', ';', '\n', '\r', '\t'], StringSplitOptions.RemoveEmptyEntries)))
        {
            string value;
            if (raw.Contains('/'))
            {
                if (!IPNetwork.TryParse(raw, out var network))
                {
                    throw new ArgumentException($"Invalid CIDR range: '{raw}'.", nameof(allowedIps));
                }

                value = network.ToString();
            }
            else
            {
                if (!IPAddress.TryParse(raw, out var ip))
                {
                    throw new ArgumentException($"Invalid IP address: '{raw}'.", nameof(allowedIps));
                }

                if (ip.IsIPv4MappedToIPv6)
                {
                    ip = ip.MapToIPv4();
                }

                var prefix = ip.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork ? 32 : 128;
                value = new IPNetwork(ip, prefix).ToString();
            }

            if (!normalized.Contains(value, StringComparer.OrdinalIgnoreCase))
            {
                normalized.Add(value);
            }
        }

        if (normalized.Count > MaxAllowedIpEntries)
        {
            throw new ArgumentException($"At most {MaxAllowedIpEntries} IP entries are allowed.", nameof(allowedIps));
        }

        return normalized.Count == 0 ? null : string.Join(' ', normalized);
    }

    public void RecordUsage(DateTimeOffset now) => LastUsedAtUtc = now;

    public bool IsExpired(DateTimeOffset now) => ExpiresAt.HasValue && ExpiresAt.Value <= now;

    public bool HasScope(string scope)
        => Scopes.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Any(s => s.Equals(scope, StringComparison.OrdinalIgnoreCase));
}
