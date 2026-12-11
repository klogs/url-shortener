using System.Globalization;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Shortener.Application.Interfaces;

namespace Shortener.Api.Auth;

public sealed class ApiKeyAuthenticationOptions : AuthenticationSchemeOptions
{
    public const string SchemeName = "ApiKey";
    public const string HeaderName = "X-Api-Key";
}

internal sealed class ApiKeyAuthenticationHandler(
    IOptionsMonitor<ApiKeyAuthenticationOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    IApiKeyAuthenticator authenticator,
    IApiKeyRateLimiter rateLimiter)
    : AuthenticationHandler<ApiKeyAuthenticationOptions>(options, logger, encoder)
{
    private const string RejectionItemKey = "ApiKeyRejection";

    private sealed record Rejection(int StatusCode, string Code, string Detail, TimeSpan? RetryAfter);

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue(ApiKeyAuthenticationOptions.HeaderName, out var headerValues))
        {
            return AuthenticateResult.NoResult();
        }

        var rawKey = headerValues.ToString();
        if (string.IsNullOrWhiteSpace(rawKey))
        {
            return AuthenticateResult.NoResult();
        }

        var apiKey = await authenticator.AuthenticateAsync(rawKey, Context.RequestAborted);
        if (apiKey is null)
        {
            return AuthenticateResult.Fail("Invalid or expired API key.");
        }

        if (!apiKey.IsIpAllowed(Context.Connection.RemoteIpAddress))
        {
            return Reject(new Rejection(
                StatusCodes.Status403Forbidden,
                "api_key_ip_not_allowed",
                "This API key is not allowed from the calling IP address.",
                null));
        }

        var limit = await rateLimiter.TryAcquireAsync(
            apiKey.Id, apiKey.RequestsPerMinute, apiKey.RequestsPerDay, Context.RequestAborted);
        if (!limit.IsAllowed)
        {
            var daily = limit.Outcome == ApiKeyRateLimitOutcome.DailyLimitExceeded;
            return Reject(new Rejection(
                StatusCodes.Status429TooManyRequests,
                daily ? "api_key_daily_limit_exceeded" : "api_key_rate_limit_exceeded",
                daily ? "The API key's daily request quota is exhausted." : "The API key's per-minute request limit was exceeded.",
                limit.RetryAfter));
        }

        await authenticator.RecordUsageAsync(apiKey, Context.RequestAborted);

        var claims = new List<Claim>
        {
            new("tid", apiKey.TenantId.ToString()),
            new("api_key_id", apiKey.Id.ToString()),
        };

        foreach (var scope in apiKey.Scopes.Split(' ', StringSplitOptions.RemoveEmptyEntries))
        {
            claims.Add(new Claim("scope", scope));
        }

        var identity = new ClaimsIdentity(claims, Scheme.Name);
        var principal = new ClaimsPrincipal(identity);
        var ticket = new AuthenticationTicket(principal, Scheme.Name);

        return AuthenticateResult.Success(ticket);
    }

    private AuthenticateResult Reject(Rejection rejection)
    {
        Context.Items[RejectionItemKey] = rejection;
        return AuthenticateResult.Fail(rejection.Detail);
    }

    protected override async Task HandleChallengeAsync(AuthenticationProperties properties)
    {
        if (Context.Items.TryGetValue(RejectionItemKey, out var value) && value is Rejection rejection)
        {
            if (rejection.RetryAfter is { } retryAfter)
            {
                Response.Headers.RetryAfter = Math.Ceiling(retryAfter.TotalSeconds).ToString(CultureInfo.InvariantCulture);
            }

            await Results.Problem(
                detail: rejection.Detail,
                statusCode: rejection.StatusCode,
                extensions: new Dictionary<string, object?> { ["code"] = rejection.Code })
                .ExecuteAsync(Context);
            return;
        }

        await base.HandleChallengeAsync(properties);
    }
}
