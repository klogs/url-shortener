using Microsoft.EntityFrameworkCore;
using Shortener.Application.Interfaces;
using Shortener.Domain.Entities;

namespace Shortener.Infrastructure.Persistence.Repositories;

internal sealed class LinkVariantRepository(ShortenerDbContext db) : ILinkVariantRepository
{
    public async Task<IReadOnlyList<LinkVariant>> ListByLinkAsync(Guid linkId, Guid tenantId, CancellationToken ct)
        => await db.LinkVariants
            .Where(v => v.LinkId == linkId && v.TenantId == tenantId)
            .OrderBy(v => v.CreatedAtUtc)
            .ToListAsync(ct);

    public Task<LinkVariant?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken ct)
        => db.LinkVariants.FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);

    public async Task AddAsync(LinkVariant variant, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await LinkRowLock.AcquireAsync(db, variant.LinkId, ct);

        db.LinkVariants.Add(variant);
        await db.SaveChangesAsync(ct);

        // A single-column update: it must not fail, or overwrite anything, just because
        // another column of the link (click counter, title, ...) changed in the meantime.
        await db.ShortLinks
            .Where(l => l.Id == variant.LinkId && !l.IsAbTest)
            .ExecuteUpdateAsync(set => set.SetProperty(l => l.IsAbTest, true), ct);

        await tx.CommitAsync(ct);
    }

    public async Task RemoveAsync(LinkVariant variant, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await LinkRowLock.AcquireAsync(db, variant.LinkId, ct);

        await db.LinkVariants.Where(v => v.Id == variant.Id).ExecuteDeleteAsync(ct);

        var anyLeft = await db.LinkVariants.AnyAsync(v => v.LinkId == variant.LinkId, ct);
        if (!anyLeft)
        {
            await db.ShortLinks
                .Where(l => l.Id == variant.LinkId && l.IsAbTest)
                .ExecuteUpdateAsync(set => set.SetProperty(l => l.IsAbTest, false), ct);
        }

        await tx.CommitAsync(ct);
    }
}
