using Microsoft.EntityFrameworkCore;

namespace Shortener.Infrastructure.Persistence;

/// <summary>
/// Serialises changes to one link's child rows (A/B variants, geo routes).
/// </summary>
/// <remarks>
/// <c>short_links.is_ab_test</c> and <c>has_geo_routes</c> mirror whether such rows exist.
/// Two requests that each add or remove a child and then set the flag from their own view of
/// the table can leave the flag wrong; holding this lock for the whole transaction makes them
/// run one after the other. It is the lock an ordinary UPDATE of the row takes, so redirect
/// reads are never blocked.
/// </remarks>
internal static class LinkRowLock
{
    /// <summary>Must be called inside a transaction; the lock is released when it ends.</summary>
    public static Task AcquireAsync(ShortenerDbContext db, Guid linkId, CancellationToken ct)
        => db.Database.ExecuteSqlAsync(
            $"SELECT 1 FROM short_links WHERE id = {linkId} FOR NO KEY UPDATE",
            ct);
}
