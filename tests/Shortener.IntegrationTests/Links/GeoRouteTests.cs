using System.Net;
using System.Net.Http.Json;
using Dapper;
using Npgsql;
using Shortener.IntegrationTests.Auth;

namespace Shortener.IntegrationTests.Links;

[Collection(IntegrationCollection.Name)]
[Trait("Category", "Integration")]
public sealed class GeoRouteTests(IntegrationFixture fixture) : IAsyncLifetime
{
    private ApiIntegrationFactory _factory = null!;
    private HttpClient _client = null!;

    // Own tenant on the unlimited plan, so these tests never run into the shared
    // tenant's link quota.
    private readonly Guid _tenantId = Guid.NewGuid();

    public async Task InitializeAsync()
    {
        await using (var conn = new NpgsqlConnection(fixture.PostgresConnectionString))
        {
            await conn.ExecuteAsync(
                """
                INSERT INTO tenants (id, name, plan, is_active, created_at_utc)
                VALUES (@Id, 'Geo Route Tests', 2, TRUE, NOW())
                """,
                new { Id = _tenantId });

            await conn.ExecuteAsync(
                """
                INSERT INTO domains (id, tenant_id, host, normalized_host, status, is_default, created_at_utc)
                VALUES (@Id, @TenantId, @Host, @Host, 'Active', TRUE, NOW())
                """,
                new { Id = Guid.NewGuid(), TenantId = _tenantId, Host = $"geo-{_tenantId:N}.test" });
        }

        _factory = new ApiIntegrationFactory(fixture);
        _client = _factory.CreateClient(new() { AllowAutoRedirect = false });
        _client.DefaultRequestHeaders.Add(TestAuthHandler.TenantIdHeader, _tenantId.ToString());
    }

    public async Task DisposeAsync()
    {
        _client.Dispose();
        await _factory.DisposeAsync();
    }

    [Fact]
    public async Task First_geo_route_is_created_and_flags_the_link()
    {
        var linkId = await CreateLinkAsync("https://example.com/geo-first");

        var res = await AddGeoRouteAsync(linkId, "TR", "https://example.com/geo-first-tr");

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.True((await GetLinkAsync(linkId)).HasGeoRoutes);
        Assert.Single(await ListGeoRoutesAsync(linkId));
    }

    [Fact]
    public async Task Geo_route_can_be_added_after_the_link_was_modified()
    {
        // Same sequence the dashboard produces: edit the link, add a variant, then a geo route.
        var linkId = await CreateLinkAsync("https://example.com/geo-after-edit");

        var edit = await _client.PutAsJsonAsync($"/api/v1/links/{linkId}", new
        {
            destinationUrl = "https://example.com/geo-after-edit",
            title = "Edited",
            redirectType = 302,
        });
        Assert.True(edit.IsSuccessStatusCode, $"edit failed: {(int)edit.StatusCode}");

        var variant = await _client.PostAsJsonAsync($"/api/v1/links/{linkId}/variants", new
        {
            label = "B",
            destinationUrl = "https://example.com/geo-after-edit-b",
            weight = 1,
        });
        Assert.Equal(HttpStatusCode.Created, variant.StatusCode);

        var res = await AddGeoRouteAsync(linkId, "TR", "https://example.com/geo-after-edit-tr");

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        var link = await GetLinkAsync(linkId);
        Assert.True(link.HasGeoRoutes);
        Assert.True(link.IsAbTest);
    }

    [Fact]
    public async Task Duplicate_country_is_rejected_with_conflict_and_leaves_one_route()
    {
        var linkId = await CreateLinkAsync("https://example.com/geo-duplicate");
        var first = await AddGeoRouteAsync(linkId, "DE", "https://example.com/geo-duplicate-de");
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var second = await AddGeoRouteAsync(linkId, "DE", "https://example.com/geo-duplicate-de-2");

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Single(await ListGeoRoutesAsync(linkId));
    }

    [Fact]
    public async Task Removing_the_last_geo_route_clears_the_flag()
    {
        var linkId = await CreateLinkAsync("https://example.com/geo-remove");
        var created = await AddGeoRouteAsync(linkId, "FR", "https://example.com/geo-remove-fr");
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var route = (await ListGeoRoutesAsync(linkId)).Single();

        var res = await _client.DeleteAsync($"/api/v1/links/{linkId}/geo-routes/{route.Id}");

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.False((await GetLinkAsync(linkId)).HasGeoRoutes);
        Assert.Empty(await ListGeoRoutesAsync(linkId));
    }

    [Fact]
    public async Task Variant_and_geo_route_added_at_the_same_time_both_succeed()
    {
        // Both requests flip a flag on the same link row. One attempt can pass by luck when
        // the requests happen not to overlap, so the link is reset and the race re-run.
        var linkId = await CreateLinkAsync("https://example.com/geo-concurrent");

        for (var attempt = 0; attempt < 15; attempt++)
        {
            var variantTask = _client.PostAsJsonAsync($"/api/v1/links/{linkId}/variants", new
            {
                label = $"B{attempt}",
                destinationUrl = "https://example.com/geo-concurrent-b",
                weight = 1,
            });
            var geoTask = AddGeoRouteAsync(linkId, "TR", "https://example.com/geo-concurrent-tr");
            await Task.WhenAll(variantTask, geoTask);

            Assert.Equal(HttpStatusCode.Created, (await variantTask).StatusCode);
            Assert.Equal(HttpStatusCode.Created, (await geoTask).StatusCode);

            var link = await GetLinkAsync(linkId);
            Assert.True(link.IsAbTest, $"attempt {attempt}: is_ab_test not set");
            Assert.True(link.HasGeoRoutes, $"attempt {attempt}: has_geo_routes not set");

            // Remove both again so the next attempt starts from cleared flags.
            var route = (await ListGeoRoutesAsync(linkId)).Single();
            var variant = (await _client.GetFromJsonAsync<VariantItem[]>($"/api/v1/links/{linkId}/variants"))!.Single();
            await Task.WhenAll(
                _client.DeleteAsync($"/api/v1/links/{linkId}/geo-routes/{route.Id}"),
                _client.DeleteAsync($"/api/v1/links/{linkId}/variants/{variant.Id}"));

            link = await GetLinkAsync(linkId);
            Assert.False(link.IsAbTest, $"attempt {attempt}: is_ab_test not cleared");
            Assert.False(link.HasGeoRoutes, $"attempt {attempt}: has_geo_routes not cleared");
        }
    }

    private async Task<Guid> CreateLinkAsync(string destinationUrl)
    {
        // Signed-in callers create links for their own tenant through the public endpoint.
        var res = await _client.PostAsJsonAsync("/api/v1/public/links", new { destinationUrl });
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        var body = await res.Content.ReadFromJsonAsync<CreatedLink>();
        return body!.Id;
    }

    private Task<HttpResponseMessage> AddGeoRouteAsync(Guid linkId, string countryCode, string destinationUrl)
        => _client.PostAsJsonAsync($"/api/v1/links/{linkId}/geo-routes", new { countryCode, destinationUrl });

    private async Task<LinkDetail> GetLinkAsync(Guid linkId)
        => (await _client.GetFromJsonAsync<LinkDetail>($"/api/v1/links/{linkId}"))!;

    private async Task<GeoRouteItem[]> ListGeoRoutesAsync(Guid linkId)
        => (await _client.GetFromJsonAsync<GeoRouteItem[]>($"/api/v1/links/{linkId}/geo-routes"))!;

    private sealed record CreatedLink(Guid Id);
    private sealed record LinkDetail(Guid Id, bool HasGeoRoutes, bool IsAbTest);
    private sealed record GeoRouteItem(Guid Id, string CountryCode);
    private sealed record VariantItem(Guid Id, string Label);
}
