using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;

namespace Shortener.Api.Auth;

/// <summary>
/// Authorization policies for endpoints that both signed-in users and API keys may call.
/// A signed-in user (Klogs IdP or social token) passes; an API key passes only when it
/// carries the endpoint group's scope.
/// </summary>
internal static class ApiKeyScopePolicy
{
    public static string NameFor(string scope) => $"ApiKeyScope:{scope}";

    /// <param name="bearerScheme">The scheme that validates user bearer tokens, or null when none is configured.</param>
    public static void Add(AuthorizationOptions options, string scope, string? bearerScheme)
    {
        options.AddPolicy(NameFor(scope), policy =>
        {
            // Bearer first: its challenge only sets headers, while the API key challenge may write
            // the response body (rate-limit / IP rejections).
            if (bearerScheme is not null)
            {
                policy.AddAuthenticationSchemes(bearerScheme);
            }

            policy.AddAuthenticationSchemes(ApiKeyAuthenticationOptions.SchemeName)
                  .RequireAuthenticatedUser()
                  .RequireAssertion(ctx => IsAllowed(ctx.User, scope));
        });
    }

    public static bool IsAllowed(ClaimsPrincipal user, string scope)
    {
        var identities = user.Identities.Where(i => i.IsAuthenticated).ToList();

        if (identities.Any(i => i.AuthenticationType != ApiKeyAuthenticationOptions.SchemeName))
        {
            return true;
        }

        return identities.Any(i => i.Claims.Any(c =>
            c.Type == "scope" && string.Equals(c.Value, scope, StringComparison.OrdinalIgnoreCase)));
    }
}
