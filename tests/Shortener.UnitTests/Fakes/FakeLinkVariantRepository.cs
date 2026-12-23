using Shortener.Application.Interfaces;
using Shortener.Domain.Entities;

namespace Shortener.UnitTests.Fakes;

internal sealed class FakeLinkVariantRepository : ILinkVariantRepository
{
    private readonly List<LinkVariant> _store = [];

    public Task<IReadOnlyList<LinkVariant>> ListByLinkAsync(Guid linkId, Guid tenantId, CancellationToken ct)
        => Task.FromResult<IReadOnlyList<LinkVariant>>(
            _store.Where(v => v.LinkId == linkId && v.TenantId == tenantId).ToList());

    public Task<LinkVariant?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken ct)
        => Task.FromResult(_store.FirstOrDefault(v => v.Id == id && v.TenantId == tenantId));

    public Task AddAsync(LinkVariant variant, CancellationToken ct)
    {
        _store.Add(variant);
        return Task.CompletedTask;
    }

    public Task RemoveAsync(LinkVariant variant, CancellationToken ct)
    {
        _store.RemoveAll(v => v.Id == variant.Id);
        return Task.CompletedTask;
    }
}
