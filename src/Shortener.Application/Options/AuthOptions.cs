using System.ComponentModel.DataAnnotations;

namespace Shortener.Application.Options;

public sealed class AuthOptions
{
    public const string SectionName = "Auth";

    [Required]
    public string Authority { get; init; } = string.Empty;

    [Required]
    public string ClientId { get; init; } = string.Empty;

    /// <summary>
    /// Social sign-in (Google / GitHub) happens in the web app, which then mints its own
    /// short-lived HS256 access token for this API. Shared secret between web and API;
    /// leave empty to disable social sign-in on the API. Must be at least 32 bytes.
    /// </summary>
    public string SocialTokenSecret { get; init; } = string.Empty;

    /// <summary><c>iss</c> of web-minted social tokens. Must match the web app's AUTH_SOCIAL_TOKEN_ISSUER.</summary>
    public string SocialTokenIssuer { get; init; } = "https://klo.gs";

    /// <summary><c>aud</c> of web-minted social tokens.</summary>
    public string SocialTokenAudience { get; init; } = "shortener-api";

    /// <summary>Claim type that carries the user's roles in IdP access tokens.</summary>
    public string RoleClaimType { get; init; } = "role";

    /// <summary>Role value (case-insensitive) that grants access to the admin area and admin API.</summary>
    public string AdminRole { get; init; } = "klogs.owner";
}
