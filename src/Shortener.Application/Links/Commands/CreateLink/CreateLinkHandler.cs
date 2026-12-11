using Microsoft.Extensions.Options;
using Shortener.Application.Billing;
using Shortener.Application.Interfaces;
using Shortener.Application.Options;
using Shortener.Domain.Entities;
using Shortener.Domain.Enums;

namespace Shortener.Application.Links.Commands.CreateLink;

public sealed class CreateLinkHandler(
    IShortLinkRepository links,
    IDomainRepository domains,
    ITenantRepository tenants,
    IShortCodeGenerator codeGenerator,
    ICaptchaVerifier captchaVerifier,
    IUrlBlocklist urlBlocklist,
    IOptions<ShortenerOptions> shortenerOptions,
    TimeProvider time)
{
    private const int MaxCollisionRetries = 3;

    public async Task<CreateLinkResult> HandleAsync(CreateLinkCommand cmd, CancellationToken ct = default)
    {
        if (cmd.IsAnonymous)
        {
            var verified = await captchaVerifier.VerifyAsync(cmd.CaptchaToken ?? string.Empty, cmd.ClientIp, ct);
            if (!verified)
            {
                throw new InvalidOperationException("CAPTCHA verification failed.");
            }
        }
        else
        {
            var tenant = await tenants.GetByIdAsync(cmd.TenantId, ct)
                ?? throw new InvalidOperationException($"Tenant {cmd.TenantId} not found.");
            var limits = PlanLimitsProvider.For(tenant.Plan);
            if (limits.MaxLinks != -1)
            {
                var count = await links.CountActiveByTenantAsync(cmd.TenantId, ct);
                if (count >= limits.MaxLinks)
                {
                    throw new InvalidOperationException(
                        $"Link quota reached for your plan ({tenant.Plan}). Maximum {limits.MaxLinks} links allowed.");
                }
            }
        }

        ValidateDestinationUrl(cmd.DestinationUrl);

        if (urlBlocklist.IsBlocked(cmd.DestinationUrl))
        {
            throw new InvalidOperationException("This destination URL is not permitted.");
        }

        // Only an active domain serves redirects: pending or disabled ones would create dead links.
        var domain = await domains.GetActiveByIdAsync(cmd.DomainId, cmd.TenantId, ct)
            ?? await GetPlatformDomainAsync(cmd.DomainId, ct)
            ?? throw new InvalidOperationException($"Domain {cmd.DomainId} not found for tenant.");

        var shortCode = await ResolveShortCodeAsync(cmd, ct);
        var now = time.GetUtcNow();

        ShortLink link;
        if (cmd.IsAnonymous)
        {
            var expiresAt = now.AddDays(shortenerOptions.Value.AnonymousExpirationDays);
            link = ShortLink.CreateAnonymous(cmd.TenantId, cmd.DomainId, shortCode, cmd.DestinationUrl, expiresAt, now);
        }
        else
        {
            link = ShortLink.CreateAuthenticated(
                cmd.TenantId, cmd.DomainId, shortCode, cmd.DestinationUrl,
                cmd.CreatedBy!.Value, cmd.ExpiresAt,
                RedirectType.Found, now);
        }

        await links.InsertAsync(link, ct);

        var shortUrl = $"https://{domain.Host}/{shortCode}";
        return new CreateLinkResult(link.Id, link.ShortCode, shortUrl, link.DestinationUrl, link.Status.ToString(), link.ExpiresAt);
    }

    private async Task<string> ResolveShortCodeAsync(CreateLinkCommand cmd, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(cmd.Alias))
        {
            var alias = cmd.Alias.Trim();
            if (await links.AliasExistsAsync(cmd.DomainId, alias, ct))
            {
                throw new InvalidOperationException("Alias already taken.");
            }

            return alias;
        }

        for (var attempt = 0; attempt < MaxCollisionRetries; attempt++)
        {
            var code = codeGenerator.Generate();
            if (!await links.AliasExistsAsync(cmd.DomainId, code, ct))
            {
                return code;
            }
        }

        throw new InvalidOperationException("Failed to generate a unique short code. Please retry.");
    }

    /// <summary>
    /// The platform's default domain (App:DefaultDomain, e.g. klo.gs) is shared: any tenant may
    /// create links on it, even though the domain row itself belongs to the default tenant.
    /// </summary>
    private async Task<TenantDomain?> GetPlatformDomainAsync(Guid domainId, CancellationToken ct)
    {
        var platformHost = shortenerOptions.Value.DefaultDomain;
        if (string.IsNullOrWhiteSpace(platformHost))
        {
            return null;
        }

        var platform = await domains.GetByNormalizedHostAsync(TenantDomain.NormalizeHost(platformHost), ct);
        return platform?.Id == domainId && platform.Status == DomainStatus.Active ? platform : null;
    }

    private static void ValidateDestinationUrl(string url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            throw new ArgumentException("Destination URL must be a valid http or https URL.");
        }
    }
}
