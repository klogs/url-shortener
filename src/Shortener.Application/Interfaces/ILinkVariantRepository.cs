using Shortener.Domain.Entities;

namespace Shortener.Application.Interfaces;

public interface ILinkVariantRepository
{
    Task<IReadOnlyList<LinkVariant>> ListByLinkAsync(Guid linkId, Guid tenantId, CancellationToken ct = default);
    Task<LinkVariant?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken ct = default);

    /// <summary>Saves the variant and marks its link as an A/B test, atomically.</summary>
    Task AddAsync(LinkVariant variant, CancellationToken ct = default);

    /// <summary>
    /// Deletes the variant and, when it was the link's last one, clears the link's A/B test
    /// flag, atomically.
    /// </summary>
    Task RemoveAsync(LinkVariant variant, CancellationToken ct = default);
}
