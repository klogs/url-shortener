using Shortener.Domain.Entities;

namespace Shortener.Application.Interfaces;

public interface IGeoRouteRepository
{
    Task<IReadOnlyList<GeoRoute>> ListByLinkAsync(Guid linkId, Guid tenantId, CancellationToken ct = default);
    Task<GeoRoute?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken ct = default);

    /// <summary>
    /// Saves the route and marks its link as geo-routed, atomically.
    /// Returns <c>false</c> and changes nothing when the link already has a route for that country.
    /// </summary>
    Task<bool> AddAsync(GeoRoute route, CancellationToken ct = default);

    /// <summary>
    /// Deletes the route and, when it was the link's last one, clears the link's geo-routed
    /// flag, atomically.
    /// </summary>
    Task RemoveAsync(GeoRoute route, CancellationToken ct = default);
}
