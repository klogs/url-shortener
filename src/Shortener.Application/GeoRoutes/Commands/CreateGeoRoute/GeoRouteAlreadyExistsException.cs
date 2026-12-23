namespace Shortener.Application.GeoRoutes.Commands.CreateGeoRoute;

/// <summary>A link can route each country to one destination only.</summary>
public sealed class GeoRouteAlreadyExistsException(string countryCode)
    : Exception($"This link already has a geo route for {countryCode}.")
{
    public string CountryCode { get; } = countryCode;
}
