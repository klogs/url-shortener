using Shortener.Application.Interfaces;
using Shortener.Domain.Entities;

namespace Shortener.UnitTests.Fakes;

internal sealed class FakeGeoRouteRepository : IGeoRouteRepository
{
    private readonly List<GeoRoute> _store = [];

    public Task<IReadOnlyList<GeoRoute>> ListByLinkAsync(Guid linkId, Guid tenantId, CancellationToken ct = default)
        => Task.FromResult<IReadOnlyList<GeoRoute>>(_store.Where(r => r.LinkId == linkId && r.TenantId == tenantId).ToList());

    public Task<GeoRoute?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken ct = default)
        => Task.FromResult(_store.FirstOrDefault(r => r.Id == id && r.TenantId == tenantId));

    public Task<bool> AddAsync(GeoRoute route, CancellationToken ct = default)
    {
        if (_store.Any(r => r.LinkId == route.LinkId && r.CountryCode == route.CountryCode))
        {
            return Task.FromResult(false);
        }

        _store.Add(route);
        return Task.FromResult(true);
    }

    public Task RemoveAsync(GeoRoute route, CancellationToken ct = default)
    {
        _store.RemoveAll(r => r.Id == route.Id);
        return Task.CompletedTask;
    }
}
