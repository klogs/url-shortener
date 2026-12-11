using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using Scalar.AspNetCore;
using Shortener.Api.Auth;

namespace Shortener.Api.OpenApi;

/// <summary>
/// OpenAPI document (<c>/openapi/v1.json</c>) and the Scalar developer reference (<c>/docs</c>).
/// Both are on by default; set <c>OpenApi__Enabled=false</c> to turn them off.
/// </summary>
internal static class OpenApiSetup
{
    public const string DocsPath = "/docs";
    private const string BearerScheme = "Bearer";

    public static bool IsEnabled(IConfiguration configuration) =>
        configuration.GetValue("OpenApi:Enabled", defaultValue: true);

    public static IServiceCollection AddShortenerOpenApi(this IServiceCollection services)
    {
        services.AddOpenApi("v1", options =>
        {
            // Only the public API surface — not health checks or the metrics scrape endpoint.
            options.ShouldInclude = d => d.RelativePath?.StartsWith("api/", StringComparison.Ordinal) == true;

            options.AddDocumentTransformer((document, _, _) =>
            {
                document.Info = new OpenApiInfo
                {
                    Title = "klo.gs API",
                    Version = "v1",
                    Description =
                        "Programmatic access to the klo.gs link shortener.\n\n" +
                        "**Authentication** — send either a user access token from the Klogs identity provider " +
                        "(`Authorization: Bearer <token>`) or an API key created in the dashboard " +
                        $"(`{ApiKeyAuthenticationOptions.HeaderName}: <key>`).\n\n" +
                        "Errors follow RFC 9457 Problem Details with a machine-readable `code` field.",
                };

                // Operations are re-tagged by resource below; drop the default per-assembly tag.
                var defaultTag = document.Tags?.FirstOrDefault(t => t.Name == typeof(OpenApiSetup).Assembly.GetName().Name);
                if (defaultTag is not null)
                {
                    document.Tags!.Remove(defaultTag);
                }

                document.Components ??= new OpenApiComponents();
                document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
                document.Components.SecuritySchemes[BearerScheme] = new OpenApiSecurityScheme
                {
                    Type = SecuritySchemeType.Http,
                    Scheme = "bearer",
                    BearerFormat = "JWT",
                    Description = "Access token issued by the Klogs identity provider.",
                };
                document.Components.SecuritySchemes[ApiKeyAuthenticationOptions.SchemeName] = new OpenApiSecurityScheme
                {
                    Type = SecuritySchemeType.ApiKey,
                    In = ParameterLocation.Header,
                    Name = ApiKeyAuthenticationOptions.HeaderName,
                    Description = "API key created under Dashboard → API keys.",
                };
                return Task.CompletedTask;
            });

            options.AddOperationTransformer((operation, context, _) =>
            {
                var path = context.Description.RelativePath ?? string.Empty;
                var tag = TagFor(path);
                operation.Tags = new HashSet<OpenApiTagReference> { new(tag, context.Document) };

                var metadata = context.Description.ActionDescriptor.EndpointMetadata;
                var requiresAuth = metadata.OfType<IAuthorizeData>().Any()
                    && !metadata.OfType<IAllowAnonymous>().Any();
                if (requiresAuth)
                {
                    operation.Security ??= [];
                    operation.Security.Add(new OpenApiSecurityRequirement
                    {
                        [new OpenApiSecuritySchemeReference(BearerScheme, context.Document)] = [],
                    });
                    operation.Security.Add(new OpenApiSecurityRequirement
                    {
                        [new OpenApiSecuritySchemeReference(ApiKeyAuthenticationOptions.SchemeName, context.Document)] = [],
                    });
                }
                return Task.CompletedTask;
            });
        });

        return services;
    }

    public static WebApplication MapShortenerOpenApi(this WebApplication app)
    {
        app.MapOpenApi();
        app.MapScalarApiReference(DocsPath, options => options
            .WithTitle("klo.gs API Reference")
            .WithDefaultHttpClient(ScalarTarget.Shell, ScalarClient.Curl)
            .AddPreferredSecuritySchemes(ApiKeyAuthenticationOptions.SchemeName, BearerScheme)
            .DisableDefaultFonts()
            .HideDeveloperTools()
            .DisableTelemetry()
            .DisableAgent()
            .DisableMcp());
        return app;
    }

    /// <summary>Groups operations by resource: /api/v1/{resource}/… and links sub-resources.</summary>
    private static string TagFor(string relativePath)
    {
        var segments = relativePath.Split('/', StringSplitOptions.RemoveEmptyEntries);
        // segments: api, v1, resource, ...
        var resource = segments.Length > 2 ? segments[2] : "general";

        if (resource == "links")
        {
            if (segments.Contains("variants"))
            {
                return "A/B Variants";
            }

            if (segments.Contains("geo-routes"))
            {
                return "Geo Routes";
            }

            if (segments.Contains("analytics") || segments.Contains("stats"))
            {
                return "Analytics";
            }
        }

        return resource switch
        {
            "links" => "Links",
            "public" => "Public",
            "domains" => "Domains",
            "api-keys" => "API Keys",
            "webhooks" => "Webhooks",
            "tenants" => "Usage",
            "gdpr" => "GDPR",
            "admin" => "Admin",
            _ => resource,
        };
    }
}
