using Microsoft.EntityFrameworkCore;
using Shortener.Application.Interfaces;
using Shortener.Domain.Entities;
using Shortener.Infrastructure.Persistence;

namespace Shortener.Infrastructure.Persistence.Repositories;

internal sealed class GeoRouteRepository(ShortenerDbContext db) : IGeoRouteRepository
{
    public async Task<IReadOnlyList<GeoRoute>> ListByLinkAsync(Guid linkId, Guid tenantId, CancellationToken ct = default)
        => await db.GeoRoutes
            .Where(r => r.LinkId == linkId && r.TenantId == tenantId)
            .ToListAsync(ct);

    public async Task<GeoRoute?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken ct = default)
        => await db.GeoRoutes
            .FirstOrDefaultAsync(r => r.Id == id && r.TenantId == tenantId, ct);

    public async Task<bool> AddAsync(GeoRoute route, CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await LinkRowLock.AcquireAsync(db, route.LinkId, ct);

        // Checked under the lock, so the unique index (link_id, country_code) is never hit.
        var taken = await db.GeoRoutes
            .AnyAsync(r => r.LinkId == route.LinkId && r.CountryCode == route.CountryCode, ct);
        if (taken)
        {
            return false;
        }

        db.GeoRoutes.Add(route);
        await db.SaveChangesAsync(ct);

        // A single-column update: it must not fail, or overwrite anything, just because
        // another column of the link (click counter, title, ...) changed in the meantime.
        await db.ShortLinks
            .Where(l => l.Id == route.LinkId && !l.HasGeoRoutes)
            .ExecuteUpdateAsync(set => set.SetProperty(l => l.HasGeoRoutes, true), ct);

        await tx.CommitAsync(ct);
        return true;
    }

    public async Task RemoveAsync(GeoRoute route, CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await LinkRowLock.AcquireAsync(db, route.LinkId, ct);

        await db.GeoRoutes.Where(r => r.Id == route.Id).ExecuteDeleteAsync(ct);

        var anyLeft = await db.GeoRoutes.AnyAsync(r => r.LinkId == route.LinkId, ct);
        if (!anyLeft)
        {
            await db.ShortLinks
                .Where(l => l.Id == route.LinkId && l.HasGeoRoutes)
                .ExecuteUpdateAsync(set => set.SetProperty(l => l.HasGeoRoutes, false), ct);
        }

        await tx.CommitAsync(ct);
    }
}
