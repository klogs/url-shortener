using Shortener.Application.Interfaces;
using Shortener.Domain.Entities;

namespace Shortener.Application.GeoRoutes.Commands.CreateGeoRoute;

public sealed class CreateGeoRouteHandler(
    IShortLinkRepository links,
    IGeoRouteRepository routes,
    TimeProvider time)
{
    public async Task<CreateGeoRouteResult> HandleAsync(CreateGeoRouteCommand cmd, CancellationToken ct = default)
    {
        if (await links.GetByIdAsync(cmd.LinkId, cmd.TenantId, ct) is null)
        {
            throw new InvalidOperationException("Link not found.");
        }

        var route = GeoRoute.Create(cmd.LinkId, cmd.TenantId, cmd.CountryCode, cmd.DestinationUrl, time.GetUtcNow());

        // The repository also keeps the link's HasGeoRoutes flag in step, in the same transaction.
        if (!await routes.AddAsync(route, ct))
        {
            throw new GeoRouteAlreadyExistsException(route.CountryCode);
        }

        return new CreateGeoRouteResult(route.Id, route.LinkId, route.CountryCode, route.DestinationUrl, route.CreatedAtUtc);
    }
}
