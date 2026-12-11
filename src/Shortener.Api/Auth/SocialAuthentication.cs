using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Shortener.Application.Options;
using Shortener.Application.Tenants;

namespace Shortener.Api.Auth;

/// <summary>
/// Google / GitHub sign-in is done by the web app (Auth.js). Those providers do not issue
/// tokens this API can use, so after the sign-in the web app mints its own short-lived HS256
/// access token (iss = <see cref="AuthOptions.SocialTokenIssuer"/>) for the user's personal tenant.
/// This API accepts it through the <see cref="SchemeName"/> scheme.
/// </summary>
internal static class SocialAuthentication
{
    public const string SchemeName = "Social";

    /// <summary>Default scheme: forwards each bearer token to the scheme that issued it.</summary>
    public const string SelectorSchemeName = "BearerSelector";

    private const int MinSecretBytes = 32;

    public static bool IsEnabled(AuthOptions? options) =>
        options is not null && !string.IsNullOrWhiteSpace(options.SocialTokenSecret);

    public static AuthenticationBuilder AddSocialJwtBearer(this AuthenticationBuilder builder, AuthOptions options)
    {
        var key = Encoding.UTF8.GetBytes(options.SocialTokenSecret);
        if (key.Length < MinSecretBytes)
        {
            throw new InvalidOperationException(
                $"Auth:SocialTokenSecret must be at least {MinSecretBytes} bytes long.");
        }

        return builder.AddJwtBearer(SchemeName, opts =>
        {
            opts.MapInboundClaims = false;
            opts.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = options.SocialTokenIssuer,
                ValidAudience = options.SocialTokenAudience,
                IssuerSigningKey = new SymmetricSecurityKey(key),
                ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                RequireExpirationTime = true,
                ClockSkew = TimeSpan.FromSeconds(30),
                // Lets IsSocial() recognise these principals regardless of which claims they carry.
                AuthenticationType = SchemeName,
                NameClaimType = "name",
            };
        });
    }

    /// <summary>
    /// Picks the scheme for a request by peeking (unvalidated) at the bearer token's issuer.
    /// The chosen scheme then fully validates it.
    /// </summary>
    public static string SelectScheme(HttpContext ctx, string socialIssuer, string fallbackScheme)
    {
        var header = ctx.Request.Headers.Authorization.ToString();
        if (header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            var raw = header["Bearer ".Length..].Trim();
            var handler = new JsonWebTokenHandler();
            if (handler.CanReadToken(raw)
                && string.Equals(handler.ReadJsonWebToken(raw).Issuer, socialIssuer, StringComparison.Ordinal))
            {
                return SchemeName;
            }
        }

        return fallbackScheme;
    }

    public static bool IsSocial(ClaimsPrincipal? user) =>
        user?.Identities.Any(i => i.IsAuthenticated && i.AuthenticationType == SchemeName) == true;
}

/// <summary>Creates the personal tenant of a social sign-in user on their first API call.</summary>
internal sealed class SocialTenantProvisioningMiddleware(RequestDelegate next, IMemoryCache cache)
{
    private static readonly TimeSpan CacheFor = TimeSpan.FromHours(1);

    public async Task InvokeAsync(HttpContext ctx, EnsurePersonalTenantHandler handler)
    {
        var user = ctx.User;
        if (SocialAuthentication.IsSocial(user)
            && Guid.TryParse(user.FindFirstValue("tenant"), out var tenantId))
        {
            var cacheKey = $"social-tenant:{tenantId}";
            if (!cache.TryGetValue(cacheKey, out _))
            {
                var name = user.FindFirstValue("email") ?? user.FindFirstValue("name");
                await handler.HandleAsync(tenantId, name, ctx.RequestAborted);
                cache.Set(cacheKey, true, CacheFor);
            }
        }

        await next(ctx);
    }
}
