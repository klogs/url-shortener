namespace Shortener.Domain.ValueObjects;

/// <summary>Scopes an API key can be granted; each one unlocks a group of endpoints.</summary>
public static class ApiKeyScopes
{
    /// <summary>Link creation (<c>POST /api/v1/links/bulk</c> and <c>POST /api/v1/public/links</c>).</summary>
    public const string LinksWrite = "links:write";

    /// <summary>Webhook management (<c>/api/v1/webhooks</c>).</summary>
    public const string Webhooks = "webhooks";

    /// <summary>Custom domain management (<c>/api/v1/domains</c>).</summary>
    public const string Domains = "domains";

    /// <summary>Plan usage (<c>GET /api/v1/tenants/me/usage</c>).</summary>
    public const string Usage = "usage";

    /// <summary>Link analytics (<c>GET /api/v1/links/{id}/analytics</c>).</summary>
    public const string Analytics = "analytics";

    public static readonly IReadOnlyList<string> All = [LinksWrite, Webhooks, Domains, Usage, Analytics];

    public static bool IsKnown(string scope)
        => All.Contains(scope, StringComparer.OrdinalIgnoreCase);

    /// <summary>Validates and normalises a requested scope list: known values only, lower-case, de-duplicated.</summary>
    public static IReadOnlyList<string> Normalize(IEnumerable<string> scopes)
    {
        var result = new List<string>();
        foreach (var raw in scopes)
        {
            var scope = raw?.Trim() ?? string.Empty;
            if (!IsKnown(scope))
            {
                throw new ArgumentException(
                    $"Unknown scope '{scope}'. Allowed scopes: {string.Join(", ", All)}.");
            }

            var canonical = All.First(s => s.Equals(scope, StringComparison.OrdinalIgnoreCase));
            if (!result.Contains(canonical))
            {
                result.Add(canonical);
            }
        }

        if (result.Count == 0)
        {
            throw new ArgumentException("At least one scope is required.");
        }

        return result;
    }
}
