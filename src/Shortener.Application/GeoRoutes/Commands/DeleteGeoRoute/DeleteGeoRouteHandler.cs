using Shortener.Application.Interfaces;

namespace Shortener.Application.GeoRoutes.Commands.DeleteGeoRoute;

public sealed class DeleteGeoRouteHandler(IGeoRouteRepository routes)
{
    public async Task HandleAsync(DeleteGeoRouteCommand cmd, CancellationToken ct = default)
    {
        var route = await routes.GetByIdAsync(cmd.RouteId, cmd.TenantId, ct)
            ?? throw new InvalidOperationException("Geo route not found.");

        // Also clears the link's HasGeoRoutes flag when this was its last route.
        await routes.RemoveAsync(route, ct);
    }
}
