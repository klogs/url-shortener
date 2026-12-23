using Shortener.Application.Interfaces;

namespace Shortener.Application.Variants.Commands.DeleteVariant;

public sealed class DeleteVariantHandler(ILinkVariantRepository variants)
{
    public async Task HandleAsync(DeleteVariantCommand cmd, CancellationToken ct = default)
    {
        var variant = await variants.GetByIdAsync(cmd.VariantId, cmd.TenantId, ct)
            ?? throw new InvalidOperationException("Variant not found.");

        // Also clears the link's IsAbTest flag when this was its last variant.
        await variants.RemoveAsync(variant, ct);
    }
}
