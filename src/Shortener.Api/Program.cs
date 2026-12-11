using System.Security.Claims;
using System.Threading.RateLimiting;
using HealthChecks.UI.Client;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;
using QRCoder;
using RabbitMQ.Client;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using Shortener.Api.Auth;
using Shortener.Application.Observability;
using Shortener.Api.Endpoints.Abuse;
using Shortener.Api.Endpoints.ApiKeys;
using Shortener.Api.Endpoints.Domains;
using Shortener.Api.Endpoints.Links;
using Shortener.Api.Endpoints.PublicLinks;
using Shortener.Api.Endpoints.Webhooks;
using Shortener.Application.Abuse.Commands.CreateAbuseReport;
using Shortener.Application.ApiKeys.Commands.CreateApiKey;
using Shortener.Application.ApiKeys.Commands.DeleteApiKey;
using Shortener.Application.ApiKeys.Commands.RevokeApiKey;
using Shortener.Application.ApiKeys.Commands.UpdateApiKey;
using Shortener.Application.ApiKeys.Queries.ListApiKeys;
using Shortener.Application.Domains.Commands.AddDomain;
using Shortener.Application.Domains.Commands.RemoveDomain;
using Shortener.Application.Domains.Commands.SetDefaultDomain;
using Shortener.Application.Domains.Commands.VerifyDomain;
using Shortener.Application.Domains.Queries.ListDomains;
using Shortener.Application.Interfaces;
using Shortener.Application.Links.Commands.BulkCreateLinks;
using Shortener.Application.Links.Commands.CreateLink;
using Shortener.Application.Links.Commands.BlockLink;
using Shortener.Application.Links.Commands.DeleteLink;
using Shortener.Application.Links.Commands.UnblockLink;
using Shortener.Application.Links.Commands.UpdateLink;
using Shortener.Application.Links.Queries.GetLink;
using Shortener.Application.Links.Queries.ListLinks;
using Shortener.Application.Options;
using Shortener.Application.GeoRoutes.Commands.CreateGeoRoute;
using Shortener.Application.GeoRoutes.Commands.DeleteGeoRoute;
using Shortener.Application.GeoRoutes.Queries;
using Shortener.Application.Gdpr;
using Shortener.Application.Links.Queries.GetLinkAnalytics;
using Shortener.Application.Links.Queries.GetTenantStats;
using Shortener.Application.Variants.Commands.CreateVariant;
using Shortener.Application.Variants.Commands.DeleteVariant;
using Shortener.Application.Variants.Queries;
using Shortener.Api.Endpoints.Billing;
using Shortener.Application.Billing;
using Shortener.Application.Admin;
using Shortener.Application.Webhooks.Commands.CreateWebhook;
using Shortener.Application.Webhooks.Commands.DeleteWebhook;
using Shortener.Application.Webhooks.Commands.UpdateWebhook;
using Shortener.Application.Webhooks.Queries;
using Shortener.Application.Webhooks.Queries.ListWebhooks;
using Shortener.Domain.Entities;
using Serilog;
using Serilog.Events;
using Shortener.Api.Middleware;
using Shortener.Api.OpenApi;
using Shortener.Application.Tenants;
using Shortener.Infrastructure;
using Shortener.Domain.ValueObjects;

Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Override("Microsoft", LogEventLevel.Warning)
    .MinimumLevel.Override("System", LogEventLevel.Warning)
    .Enrich.FromLogContext()
    .Enrich.WithProperty("service", "shortener-api")
    .WriteTo.Console(new Serilog.Formatting.Compact.CompactJsonFormatter())
    .CreateBootstrapLogger();

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((ctx, services, cfg) => cfg
    .ReadFrom.Configuration(ctx.Configuration)
    .ReadFrom.Services(services)
    .MinimumLevel.Override("Microsoft", LogEventLevel.Warning)
    .MinimumLevel.Override("System", LogEventLevel.Warning)
    .MinimumLevel.Override("Microsoft.AspNetCore.Hosting.Diagnostics", LogEventLevel.Information)
    .Enrich.FromLogContext()
    .Enrich.WithProperty("service", "shortener-api")
    .WriteTo.Console(new Serilog.Formatting.Compact.CompactJsonFormatter()));

var dbConnStr = builder.Configuration.GetSection("Database").Get<DatabaseOptions>()?.ConnectionString ?? string.Empty;
var redisConnStr = builder.Configuration.GetSection(RedisOptions.SectionName).Get<RedisOptions>()?.ConnectionString ?? string.Empty;

builder.Services.AddHealthChecks()
    .AddNpgSql(dbConnStr, tags: ["ready"])
    .AddRedis(redisConnStr, tags: ["ready"])
    .AddRabbitMQ(async sp =>
    {
        var opts = sp.GetRequiredService<IOptions<RabbitMqOptions>>().Value;
        var factory = new ConnectionFactory
        {
            HostName = opts.Host,
            Port = opts.Port,
            VirtualHost = opts.VirtualHost,
            UserName = opts.Username,
            Password = opts.Password,
        };
        return await factory.CreateConnectionAsync();
    }, tags: ["ready"]);

builder.Services.AddSingleton(TimeProvider.System);

// Options
builder.Services.Configure<ShortenerOptions>(
    builder.Configuration.GetSection(ShortenerOptions.SectionName));
builder.Services.Configure<RedisOptions>(
    builder.Configuration.GetSection(RedisOptions.SectionName));
builder.Services.Configure<DatabaseOptions>(
    builder.Configuration.GetSection("Database"));
builder.Services.Configure<RateLimitOptions>(
    builder.Configuration.GetSection(RateLimitOptions.SectionName));
builder.Services.Configure<AuthOptions>(
    builder.Configuration.GetSection(AuthOptions.SectionName));

// Infrastructure
builder.Services.AddInfrastructure(builder.Configuration);

// Handlers
builder.Services.AddScoped<CreateLinkHandler>();
builder.Services.AddScoped<ListLinksHandler>();
builder.Services.AddScoped<GetLinkHandler>();
builder.Services.AddScoped<UpdateLinkHandler>();
builder.Services.AddScoped<DeleteLinkHandler>();

// Domain handlers
builder.Services.AddScoped<AddDomainHandler>();
builder.Services.AddScoped<ListDomainsHandler>();
builder.Services.AddScoped<VerifyDomainHandler>();
builder.Services.AddScoped<RemoveDomainHandler>();
builder.Services.AddScoped<SetDefaultDomainHandler>();

// API key handlers
builder.Services.AddScoped<CreateApiKeyHandler>();
builder.Services.AddScoped<ListApiKeysHandler>();
builder.Services.AddScoped<RevokeApiKeyHandler>();
builder.Services.AddScoped<DeleteApiKeyHandler>();
builder.Services.AddScoped<UpdateApiKeyHandler>();

// Variant (A/B) handlers
builder.Services.AddScoped<CreateVariantHandler>();
builder.Services.AddScoped<DeleteVariantHandler>();
builder.Services.AddScoped<ListVariantsHandler>();

// Geo route handlers
builder.Services.AddScoped<CreateGeoRouteHandler>();
builder.Services.AddScoped<DeleteGeoRouteHandler>();
builder.Services.AddScoped<ListGeoRoutesHandler>();

// Stats + analytics handlers
builder.Services.AddScoped<GetTenantStatsHandler>();
builder.Services.AddScoped<GetLinkAnalyticsHandler>();

// Billing
builder.Services.AddScoped<GetTenantUsageHandler>();
builder.Services.AddScoped<ChangeTenantPlanHandler>();

// Admin
builder.Services.AddScoped<GetSystemStatsHandler>();
builder.Services.AddScoped<ListTenantsHandler>();

// Webhook deliveries
builder.Services.AddScoped<GetWebhookDeliveriesHandler>();

// GDPR
builder.Services.AddScoped<DeleteTenantDataHandler>();

// Block / unblock / abuse report handlers
builder.Services.AddScoped<BlockLinkHandler>();
builder.Services.AddScoped<UnblockLinkHandler>();
builder.Services.AddScoped<CreateAbuseReportHandler>();

// Bulk create handler
builder.Services.AddScoped<BulkCreateLinksHandler>();

// Webhook handlers
builder.Services.AddScoped<CreateWebhookHandler>();
builder.Services.AddScoped<ListWebhooksHandler>();
builder.Services.AddScoped<UpdateWebhookHandler>();
builder.Services.AddScoped<DeleteWebhookHandler>();

// Authentication: JWT bearer from the Klogs IdP (primary) + API key (secondary)
// + web-minted social tokens for Google / GitHub users (optional, see SocialAuthentication).
var authOptions = builder.Configuration.GetSection(AuthOptions.SectionName).Get<AuthOptions>();
var idpConfigured = authOptions is not null && !string.IsNullOrWhiteSpace(authOptions.Authority);
var socialEnabled = SocialAuthentication.IsEnabled(authOptions);
// The scheme that validates user bearer tokens (null: auth not configured).
string? bearerScheme = socialEnabled
    ? SocialAuthentication.SelectorSchemeName
    : idpConfigured ? JwtBearerDefaults.AuthenticationScheme : null;

var authBuilder = socialEnabled
    // Both kinds of bearer token arrive in the same header; route each to its own validator.
    ? builder.Services.AddAuthentication(SocialAuthentication.SelectorSchemeName)
        .AddPolicyScheme(SocialAuthentication.SelectorSchemeName, "Bearer token", opts =>
            opts.ForwardDefaultSelector = ctx => SocialAuthentication.SelectScheme(
                ctx,
                authOptions!.SocialTokenIssuer,
                idpConfigured ? JwtBearerDefaults.AuthenticationScheme : SocialAuthentication.SchemeName))
    : idpConfigured
        ? builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        // Auth not configured — allow anonymous for local dev
        : builder.Services.AddAuthentication();

if (idpConfigured)
{
    authBuilder.AddJwtBearer(opts =>
    {
        opts.Authority = authOptions!.Authority;
        opts.MapInboundClaims = false;
        // sandbox-idp issues tokens without an aud claim; issuer validation is sufficient.
        opts.TokenValidationParameters.ValidateAudience = false;
    });
}

if (socialEnabled)
{
    authBuilder.AddSocialJwtBearer(authOptions!);
}

authBuilder.AddScheme<ApiKeyAuthenticationOptions, ApiKeyAuthenticationHandler>(
    ApiKeyAuthenticationOptions.SchemeName, _ => { });

builder.Services.AddMemoryCache();
builder.Services.AddScoped<EnsurePersonalTenantHandler>();

builder.Services.AddAuthorization(opts =>
{
    opts.AddPolicy("ApiKeyLinksWrite", policy =>
        policy.AddAuthenticationSchemes(ApiKeyAuthenticationOptions.SchemeName)
              .RequireAuthenticatedUser()
              .RequireClaim("scope", ApiKeyScopes.LinksWrite));

    // Endpoint groups API keys can reach when granted the matching scope; signed-in users always can.
    foreach (var scope in new[] { ApiKeyScopes.Webhooks, ApiKeyScopes.Domains, ApiKeyScopes.Usage, ApiKeyScopes.Analytics })
    {
        ApiKeyScopePolicy.Add(opts, scope, bearerScheme);
    }

    // Admins carry the admin role (default "klogs.owner") from the Klogs IdP. Anyone can sign in with Google / GitHub,
    // so those users are never admins even if their token somehow had a role claim.
    var roleClaimType = authOptions?.RoleClaimType ?? "role";
    var adminRole = authOptions?.AdminRole ?? "klogs.owner";
    opts.AddPolicy("Admin", policy =>
        policy.RequireAuthenticatedUser()
              .RequireAssertion(ctx =>
                  !SocialAuthentication.IsSocial(ctx.User)
                  && ctx.User.FindAll(roleClaimType)
                      .Any(c => string.Equals(c.Value, adminRole, StringComparison.OrdinalIgnoreCase))));
});

// Rate limiting
builder.Services.AddRateLimiter(rateLimiter =>
{
    rateLimiter.AddSlidingWindowLimiter("public-create", options =>
    {
        var rateLimitOptions = builder.Configuration
            .GetSection(RateLimitOptions.SectionName)
            .Get<RateLimitOptions>() ?? new RateLimitOptions();

        options.PermitLimit = rateLimitOptions.PublicCreatePerMinute;
        options.Window = TimeSpan.FromMinutes(1);
        options.SegmentsPerWindow = 6;
        options.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        options.QueueLimit = 0;
    });

    rateLimiter.AddSlidingWindowLimiter("public-reports", options =>
    {
        var rateLimitOptions = builder.Configuration
            .GetSection(RateLimitOptions.SectionName)
            .Get<RateLimitOptions>() ?? new RateLimitOptions();

        options.PermitLimit = rateLimitOptions.PublicReportPerMinute;
        options.Window = TimeSpan.FromMinutes(1);
        options.SegmentsPerWindow = 4;
        options.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        options.QueueLimit = 0;
    });

    rateLimiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    rateLimiter.OnRejected = (ctx, _) =>
    {
        ctx.HttpContext.Response.Headers.RetryAfter = "60";
        return ValueTask.CompletedTask;
    };
});

// OpenTelemetry
builder.Services.AddSingleton<ShortenerMetrics>();

var otelEndpoint = builder.Configuration["Otel:Endpoint"];
builder.Services
    .AddOpenTelemetry()
    .ConfigureResource(r => r.AddService("shortener-api", serviceVersion: "1.0.0"))
    .WithTracing(tracing =>
    {
        tracing
            .AddAspNetCoreInstrumentation()
            .AddHttpClientInstrumentation();
        if (!string.IsNullOrEmpty(otelEndpoint))
        {
            tracing.AddOtlpExporter(o => o.Endpoint = new Uri(otelEndpoint));
        }
    })
    .WithMetrics(metrics =>
    {
        metrics
            .AddAspNetCoreInstrumentation()
            .AddHttpClientInstrumentation()
            .AddMeter(ShortenerMetrics.MeterName)
            .AddPrometheusExporter();
        if (!string.IsNullOrEmpty(otelEndpoint))
        {
            metrics.AddOtlpExporter(o => o.Endpoint = new Uri(otelEndpoint));
        }
    });

// The API runs behind nginx (and, for browser calls, the Next.js /api proxy, which
// drops the original Host). Honour X-Forwarded-Host/Proto/For so that host-based
// domain resolution (anonymous link creation) and client-IP logic see the real values.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor
        | ForwardedHeaders.XForwardedProto
        | ForwardedHeaders.XForwardedHost;
    // Proxies live on the internal Docker network with dynamic IPs.
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

var openApiEnabled = OpenApiSetup.IsEnabled(builder.Configuration);
if (openApiEnabled)
{
    builder.Services.AddShortenerOpenApi();
}

var app = builder.Build();

app.UseForwardedHeaders();
app.UseMiddleware<SecurityHeadersMiddleware>();
if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}
app.UseSerilogRequestLogging(opts =>
{
    opts.MessageTemplate = "HTTP {RequestMethod} {RequestPath} responded {StatusCode} in {Elapsed:0.0000} ms";
    opts.GetLevel = (ctx, elapsed, ex) =>
        ex is null && ctx.Response.StatusCode < 500
            ? LogEventLevel.Information
            : LogEventLevel.Error;
});
app.UseAuthentication();
app.UseMiddleware<SocialTenantProvisioningMiddleware>();
app.UseAuthorization();
app.UseRateLimiter();

app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready"),
    ResponseWriter = UIResponseWriter.WriteHealthCheckUIResponse,
});
app.MapPrometheusScrapingEndpoint("/metrics");

// ── Developer docs: OpenAPI document + Scalar reference ──────────────────────
if (openApiEnabled)
{
    app.MapShortenerOpenApi();
}

// ── Public: anonymous link creation ──────────────────────────────────────────

app.MapPost("/api/v1/public/links", async (
    CreatePublicLinkRequest request,
    HttpContext ctx,
    ClaimsPrincipal user,
    CreateLinkHandler handler,
    IDomainRepository domainRepository,
    IOptions<ShortenerOptions> shortenerOptions,
    CancellationToken ct) =>
{
    // The default authentication scheme validates bearer tokens only. An API key has to be
    // authenticated here explicitly, otherwise the call is treated as anonymous: the domain is
    // then looked up by the request's Host and the body's domainId is ignored.
    if (ctx.Request.Headers.ContainsKey(ApiKeyAuthenticationOptions.HeaderName))
    {
        var apiKeyResult = await ctx.AuthenticateAsync(ApiKeyAuthenticationOptions.SchemeName);
        if (!apiKeyResult.Succeeded)
        {
            // Writes the 401, or the 403 / 429 the key's IP and rate-limit rules produced.
            await ctx.ChallengeAsync(ApiKeyAuthenticationOptions.SchemeName);
            return Results.Empty;
        }

        if (!ApiKeyScopePolicy.IsAllowed(apiKeyResult.Principal, ApiKeyScopes.LinksWrite))
        {
            return Results.Problem(
                $"This API key lacks the '{ApiKeyScopes.LinksWrite}' scope.",
                statusCode: StatusCodes.Status403Forbidden,
                extensions: new Dictionary<string, object?> { ["code"] = "api_key_scope_missing" });
        }

        user = apiKeyResult.Principal;
        ctx.User = user;
    }

    TenantDomain? domain = null;
    Guid? ownerTenantId = null;

    if (user.Identity?.IsAuthenticated != true)
    {
        // Anonymous: the domain the request was sent to, else the shared platform domain.
        // A domainId may only name one of those two: an anonymous caller owns no domains.
        var normalizedHost = TenantDomain.NormalizeHost(ctx.Request.Host.Value ?? string.Empty);
        var hostDomain = await domainRepository.GetByNormalizedHostAsync(normalizedHost, ct);
        if (hostDomain?.Status != Shortener.Domain.Enums.DomainStatus.Active)
        {
            hostDomain = null;
        }

        var platformDomain = await GetPlatformDomainAsync(domainRepository, shortenerOptions.Value, ct);
        domain = request.DomainId is { } requestedId
            ? hostDomain?.Id == requestedId ? hostDomain
              : platformDomain?.Id == requestedId ? platformDomain
              : null
            : hostDomain ?? platformDomain;
    }
    else
    {
        var tenantId = ResolveTenantId(user);
        if (tenantId is null)
        {
            return Results.Forbid();
        }

        domain = await ResolveLinkDomainAsync(domainRepository, shortenerOptions.Value, tenantId.Value, request.DomainId, ct);

        // A signed-in caller's link always belongs to their own tenant.
        ownerTenantId = domain is null ? null : tenantId;
    }

    if (domain is null)
    {
        return Results.Problem("Domain not found.", statusCode: StatusCodes.Status404NotFound);
    }

    var clientIp = ctx.Connection.RemoteIpAddress?.ToString();
    CreateLinkCommand command;
    if (ownerTenantId is not null)
    {
        var userId = ResolveActorId(user);
        if (userId is null)
        {
            return Results.Forbid();
        }

        // A signed-in user's own link: no expiry, counts against their plan's quota.
        command = new CreateLinkCommand(
            TenantId: ownerTenantId.Value,
            DomainId: domain.Id,
            DestinationUrl: request.DestinationUrl,
            Alias: null,
            ExpiresAt: null,
            IsAnonymous: false,
            CreatedBy: userId,
            CaptchaToken: null,
            ClientIp: clientIp);
    }
    else
    {
        command = new CreateLinkCommand(
            TenantId: domain.TenantId,
            DomainId: domain.Id,
            DestinationUrl: request.DestinationUrl,
            Alias: null,
            ExpiresAt: null,
            IsAnonymous: true,
            CreatedBy: null,
            CaptchaToken: request.CaptchaToken,
            ClientIp: clientIp);
    }

    try
    {
        var result = await handler.HandleAsync(command, ct);
        return Results.Created($"/api/v1/links/{result.Id}", result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status422UnprocessableEntity);
    }
}).RequireRateLimiting("public-create");

// ── Authenticated: tenant stats ───────────────────────────────────────────────

app.MapGet("/api/v1/links/stats", async (
    ClaimsPrincipal user,
    GetTenantStatsHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new GetTenantStatsQuery(tenantId.Value), ct);
    return Results.Ok(result);
}).RequireAuthorization();

// ── Authenticated: link CRUD ──────────────────────────────────────────────────

var links = app.MapGroup("/api/v1/links").RequireAuthorization();

links.MapGet("/", async (
    ClaimsPrincipal user,
    ListLinksHandler handler,
    int pageSize = 20,
    Guid? after = null,
    CancellationToken ct = default) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new ListLinksQuery(tenantId.Value, pageSize, after), ct);
    return Results.Ok(result);
});

links.MapGet("/{id:guid}", async (
    Guid id,
    ClaimsPrincipal user,
    GetLinkHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new GetLinkQuery(id, tenantId.Value), ct);
    return result is null ? Results.NotFound() : Results.Ok(result);
});

links.MapPut("/{id:guid}", async (
    Guid id,
    UpdateLinkRequest request,
    ClaimsPrincipal user,
    UpdateLinkHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    var userId = ResolveUserId(user);
    if (tenantId is null || userId is null)
    {
        return Results.Forbid();
    }

    var command = new UpdateLinkCommand(
        id, tenantId.Value, userId.Value,
        request.DestinationUrl, request.Title, request.ExpiresAt, request.RedirectType);

    try
    {
        await handler.HandleAsync(command, ct);
        return Results.NoContent();
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
});

links.MapDelete("/{id:guid}", async (
    Guid id,
    ClaimsPrincipal user,
    DeleteLinkHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    var userId = ResolveUserId(user);
    if (tenantId is null || userId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new DeleteLinkCommand(id, tenantId.Value, userId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException)
    {
        return Results.NotFound();
    }
});

// ── Authenticated: domain management ─────────────────────────────────────────

var domains = app.MapGroup("/api/v1/domains")
    .RequireAuthorization(ApiKeyScopePolicy.NameFor(ApiKeyScopes.Domains));

domains.MapGet("/", async (
    ClaimsPrincipal user,
    ListDomainsHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new ListDomainsQuery(tenantId.Value), ct);
    return Results.Ok(result);
});

domains.MapPost("/", async (
    AddDomainRequest request,
    ClaimsPrincipal user,
    AddDomainHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        var result = await handler.HandleAsync(new AddDomainCommand(tenantId.Value, request.Host), ct);
        return Results.Created($"/api/v1/domains/{result.Id}", result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status409Conflict);
    }
});

domains.MapPost("/{id:guid}/verify", async (
    Guid id,
    ClaimsPrincipal user,
    VerifyDomainHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new VerifyDomainCommand(id, tenantId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException ex)
    {
        var status = ex.Message.Contains("not found") ? StatusCodes.Status404NotFound : StatusCodes.Status422UnprocessableEntity;
        return Results.Problem(ex.Message, statusCode: status);
    }
});

domains.MapPost("/{id:guid}/set-default", async (
    Guid id,
    ClaimsPrincipal user,
    SetDefaultDomainHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new SetDefaultDomainCommand(id, tenantId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
});

domains.MapDelete("/{id:guid}", async (
    Guid id,
    ClaimsPrincipal user,
    RemoveDomainHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new RemoveDomainCommand(id, tenantId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException ex)
    {
        var status = ex.Message.Contains("not found") ? StatusCodes.Status404NotFound : StatusCodes.Status422UnprocessableEntity;
        return Results.Problem(ex.Message, statusCode: status);
    }
});

// ── Authenticated: API key management ────────────────────────────────────────

var apiKeys = app.MapGroup("/api/v1/api-keys").RequireAuthorization();

apiKeys.MapGet("/", async (
    ClaimsPrincipal user,
    ListApiKeysHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new ListApiKeysQuery(tenantId.Value), ct);
    return Results.Ok(result);
});

apiKeys.MapPost("/", async (
    CreateApiKeyRequest request,
    ClaimsPrincipal user,
    CreateApiKeyHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        // Request limits are admin-controlled; tenants can only restrict by IP.
        var command = new CreateApiKeyCommand(
            tenantId.Value, request.Name, request.Scopes, request.ExpiresAt, request.AllowedIps);
        var result = await handler.HandleAsync(command, ct);
        return Results.Created($"/api/v1/api-keys/{result.Id}", result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
});

apiKeys.MapPut("/{id:guid}", async (
    Guid id,
    UpdateApiKeyRequest request,
    ClaimsPrincipal user,
    UpdateApiKeyHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        var command = new UpdateApiKeyCommand(
            id, tenantId.Value, request.Name, request.Scopes, request.ExpiresAt,
            request.AllowedIps, request.RequestsPerMinute, request.RequestsPerDay,
            CanChangeRateLimits: false);
        var result = await handler.HandleAsync(command, ct);
        return Results.Ok(result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
    catch (InvalidOperationException)
    {
        return Results.NotFound();
    }
});

apiKeys.MapPost("/{id:guid}/revoke", async (
    Guid id,
    ClaimsPrincipal user,
    RevokeApiKeyHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new RevokeApiKeyCommand(id, tenantId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException)
    {
        return Results.NotFound();
    }
});

// Permanent: the key row is removed, not just revoked.
apiKeys.MapDelete("/{id:guid}", async (
    Guid id,
    ClaimsPrincipal user,
    DeleteApiKeyHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new DeleteApiKeyCommand(id, tenantId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException)
    {
        return Results.NotFound();
    }
});

// ── Bulk create (API key with links:write scope) ──────────────────────────────

app.MapPost("/api/v1/links/bulk", async (
    BulkCreateRequest request,
    ClaimsPrincipal user,
    BulkCreateLinksHandler handler,
    IDomainRepository domainRepository,
    IOptions<ShortenerOptions> shortenerOptions,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    // API keys carry no user ("sub"); the key itself is recorded as the creator.
    var userId = ResolveActorId(user);
    if (tenantId is null || userId is null)
    {
        return Results.Forbid();
    }

    var domain = await ResolveLinkDomainAsync(
        domainRepository, shortenerOptions.Value, tenantId.Value, request.DomainId, ct);
    if (domain is null)
    {
        return Results.Problem("Domain not found.", statusCode: StatusCodes.Status404NotFound);
    }

    var items = (request.Links ?? [])
        .Select(l => new BulkLinkItem(l.DestinationUrl, l.Alias, l.ExpiresAt))
        .ToList();

    try
    {
        var command = new BulkCreateLinksCommand(tenantId.Value, domain.Id, userId.Value, items);
        var result = await handler.HandleAsync(command, ct);
        return Results.Ok(result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status422UnprocessableEntity);
    }
}).RequireAuthorization("ApiKeyLinksWrite");

// ── Authenticated: webhook management ────────────────────────────────────────

var webhooks = app.MapGroup("/api/v1/webhooks")
    .RequireAuthorization(ApiKeyScopePolicy.NameFor(ApiKeyScopes.Webhooks));

webhooks.MapGet("/", async (
    ClaimsPrincipal user,
    ListWebhooksHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new ListWebhooksQuery(tenantId.Value), ct);
    return Results.Ok(result);
});

webhooks.MapPost("/", async (
    CreateWebhookRequest request,
    ClaimsPrincipal user,
    CreateWebhookHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        var command = new CreateWebhookCommand(tenantId.Value, request.Url, request.Events);
        var result = await handler.HandleAsync(command, ct);
        return Results.Created($"/api/v1/webhooks/{result.Id}", result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
});

webhooks.MapPut("/{id:guid}", async (
    Guid id,
    UpdateWebhookRequest request,
    ClaimsPrincipal user,
    UpdateWebhookHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        var command = new UpdateWebhookCommand(id, tenantId.Value, request.Url, request.Events, request.IsActive);
        await handler.HandleAsync(command, ct);
        return Results.NoContent();
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
    catch (InvalidOperationException)
    {
        return Results.NotFound();
    }
});

webhooks.MapDelete("/{id:guid}", async (
    Guid id,
    ClaimsPrincipal user,
    DeleteWebhookHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new DeleteWebhookCommand(id, tenantId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException)
    {
        return Results.NotFound();
    }
});

webhooks.MapGet("/{id:guid}/deliveries", async (
    Guid id,
    ClaimsPrincipal user,
    GetWebhookDeliveriesHandler handler,
    int pageSize = 20,
    CancellationToken ct = default) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new GetWebhookDeliveriesQuery(id, tenantId.Value, pageSize), ct);
    return Results.Ok(result);
});

// ── Authenticated: A/B variants ──────────────────────────────────────────────

links.MapGet("/{id:guid}/variants", async (
    Guid id,
    ClaimsPrincipal user,
    ListVariantsHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new ListVariantsQuery(id, tenantId.Value), ct);
    return Results.Ok(result);
});

links.MapPost("/{id:guid}/variants", async (
    Guid id,
    CreateVariantRequest request,
    ClaimsPrincipal user,
    CreateVariantHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        var command = new CreateVariantCommand(id, tenantId.Value, request.Label, request.DestinationUrl, request.Weight);
        var result = await handler.HandleAsync(command, ct);
        return Results.Created($"/api/v1/links/{id}/variants/{result.Id}", result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
});

links.MapDelete("/{id:guid}/variants/{variantId:guid}", async (
    Guid id,
    Guid variantId,
    ClaimsPrincipal user,
    DeleteVariantHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new DeleteVariantCommand(variantId, tenantId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException)
    {
        return Results.NotFound();
    }
});

// ── Authenticated: geo routes ────────────────────────────────────────────────

links.MapGet("/{id:guid}/geo-routes", async (
    Guid id,
    ClaimsPrincipal user,
    ListGeoRoutesHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new ListGeoRoutesQuery(id, tenantId.Value), ct);
    return Results.Ok(result);
});

links.MapPost("/{id:guid}/geo-routes", async (
    Guid id,
    CreateGeoRouteRequest request,
    ClaimsPrincipal user,
    CreateGeoRouteHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        var command = new CreateGeoRouteCommand(id, tenantId.Value, request.CountryCode, request.DestinationUrl);
        var result = await handler.HandleAsync(command, ct);
        return Results.Created($"/api/v1/links/{id}/geo-routes/{result.Id}", result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
});

links.MapDelete("/{id:guid}/geo-routes/{routeId:guid}", async (
    Guid id,
    Guid routeId,
    ClaimsPrincipal user,
    DeleteGeoRouteHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new DeleteGeoRouteCommand(routeId, tenantId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException)
    {
        return Results.NotFound();
    }
});

// ── Authenticated: block / unblock link ──────────────────────────────────────

links.MapPost("/{id:guid}/block", async (
    Guid id,
    ClaimsPrincipal user,
    BlockLinkHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    var userId = ResolveUserId(user);
    if (tenantId is null || userId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new BlockLinkCommand(id, tenantId.Value, userId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException)
    {
        return Results.NotFound();
    }
});

links.MapPost("/{id:guid}/unblock", async (
    Guid id,
    ClaimsPrincipal user,
    UnblockLinkHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    var userId = ResolveUserId(user);
    if (tenantId is null || userId is null)
    {
        return Results.Forbid();
    }

    try
    {
        await handler.HandleAsync(new UnblockLinkCommand(id, tenantId.Value, userId.Value), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException ex)
    {
        var status = ex.Message.Contains("not found") ? StatusCodes.Status404NotFound : StatusCodes.Status422UnprocessableEntity;
        return Results.Problem(ex.Message, statusCode: status);
    }
});

// ── Authenticated: QR code ───────────────────────────────────────────────────

links.MapGet("/{id:guid}/qr", async (
    Guid id,
    ClaimsPrincipal user,
    GetLinkHandler getLinkHandler,
    IDomainRepository domainRepository,
    string format = "png",
    int size = 10,
    CancellationToken ct = default) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var link = await getLinkHandler.HandleAsync(new GetLinkQuery(id, tenantId.Value), ct);
    if (link is null)
    {
        return Results.NotFound();
    }

    var domain = await domainRepository.GetByIdAsync(link.DomainId, tenantId.Value, ct);
    if (domain is null)
    {
        return Results.NotFound();
    }

    var shortUrl = $"https://{domain.Host}/{link.ShortCode}";
    var clampedSize = Math.Clamp(size, 1, 20);

    using var qrGenerator = new QRCodeGenerator();
    var qrData = qrGenerator.CreateQrCode(shortUrl, QRCodeGenerator.ECCLevel.Q);

    if (format.Equals("svg", StringComparison.OrdinalIgnoreCase))
    {
        using var svgCode = new SvgQRCode(qrData);
        var svg = svgCode.GetGraphic(clampedSize);
        return Results.Content(svg, "image/svg+xml");
    }

    using var pngCode = new PngByteQRCode(qrData);
    var png = pngCode.GetGraphic(clampedSize);
    return Results.File(png, "image/png");
});

// ── Authenticated: analytics ─────────────────────────────────────────────────

// Mapped outside the links group: that group's default policy only admits signed-in users.
app.MapGet("/api/v1/links/{id:guid}/analytics", async (
    Guid id,
    ClaimsPrincipal user,
    GetLinkAnalyticsHandler handler,
    int days = 30,
    CancellationToken ct = default) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new GetLinkAnalyticsQuery(id, tenantId.Value, days), ct);
    return Results.Ok(result);
}).RequireAuthorization(ApiKeyScopePolicy.NameFor(ApiKeyScopes.Analytics));

// ── GDPR: tenant data deletion ───────────────────────────────────────────────

app.MapDelete("/api/v1/gdpr/my-data", async (
    ClaimsPrincipal user,
    DeleteTenantDataHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    await handler.HandleAsync(new DeleteTenantDataCommand(tenantId.Value), ct);
    return Results.NoContent();
}).RequireAuthorization();

// ── Billing: tenant usage + plan management ──────────────────────────────────

// ── Authenticated: current user capabilities ─────────────────────────────────
// Lets the UI decide what to show (e.g. the Admin menu) from the same policies the API enforces.

app.MapGet("/api/v1/me", async (
    ClaimsPrincipal user,
    IAuthorizationService authorization) =>
{
    var isAdmin = (await authorization.AuthorizeAsync(user, "Admin")).Succeeded;
    return Results.Ok(new { IsAdmin = isAdmin });
}).RequireAuthorization();

app.MapGet("/api/v1/tenants/me/usage", async (
    ClaimsPrincipal user,
    GetTenantUsageHandler handler,
    CancellationToken ct) =>
{
    var tenantId = ResolveTenantId(user);
    if (tenantId is null)
    {
        return Results.Forbid();
    }

    var result = await handler.HandleAsync(new GetTenantUsageQuery(tenantId.Value), ct);
    return Results.Ok(result);
}).RequireAuthorization(ApiKeyScopePolicy.NameFor(ApiKeyScopes.Usage));

app.MapPut("/api/v1/admin/tenants/{id:guid}/plan", async (
    Guid id,
    ChangeTenantPlanRequest request,
    ChangeTenantPlanHandler handler,
    CancellationToken ct) =>
{
    try
    {
        await handler.HandleAsync(new ChangeTenantPlanCommand(id, request.Plan), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
}).RequireAuthorization("Admin");

app.MapGet("/api/v1/admin/stats", async (
    GetSystemStatsHandler handler,
    CancellationToken ct) =>
{
    var result = await handler.HandleAsync(new GetSystemStatsQuery(), ct);
    return Results.Ok(result);
}).RequireAuthorization("Admin");

app.MapGet("/api/v1/admin/tenants", async (
    ListTenantsHandler handler,
    int pageSize = 25,
    Guid? after = null,
    CancellationToken ct = default) =>
{
    var result = await handler.HandleAsync(new ListTenantsQuery(pageSize, after), ct);
    return Results.Ok(result);
}).RequireAuthorization("Admin");

app.MapGet("/api/v1/admin/tenants/{id:guid}", async (
    Guid id,
    GetTenantUsageHandler handler,
    CancellationToken ct) =>
{
    try
    {
        var result = await handler.HandleAsync(new GetTenantUsageQuery(id), ct);
        return Results.Ok(result);
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
}).RequireAuthorization("Admin");

// ── Admin: tenant API key management ─────────────────────────────────────────

var adminApiKeys = app.MapGroup("/api/v1/admin/tenants/{tenantId:guid}/api-keys")
    .RequireAuthorization("Admin");

adminApiKeys.MapGet("/", async (
    Guid tenantId,
    ITenantRepository tenants,
    ListApiKeysHandler handler,
    CancellationToken ct) =>
{
    if (await tenants.GetByIdAsync(tenantId, ct) is null)
    {
        return Results.Problem("Tenant not found.", statusCode: StatusCodes.Status404NotFound);
    }

    var result = await handler.HandleAsync(new ListApiKeysQuery(tenantId), ct);
    return Results.Ok(result);
});

adminApiKeys.MapPost("/", async (
    Guid tenantId,
    CreateApiKeyRequest request,
    ITenantRepository tenants,
    CreateApiKeyHandler handler,
    CancellationToken ct) =>
{
    if (await tenants.GetByIdAsync(tenantId, ct) is null)
    {
        return Results.Problem("Tenant not found.", statusCode: StatusCodes.Status404NotFound);
    }

    try
    {
        var command = new CreateApiKeyCommand(
            tenantId, request.Name, request.Scopes, request.ExpiresAt,
            request.AllowedIps, request.RequestsPerMinute, request.RequestsPerDay);
        var result = await handler.HandleAsync(command, ct);
        return Results.Created($"/api/v1/admin/tenants/{tenantId}/api-keys/{result.Id}", result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
});

adminApiKeys.MapPut("/{id:guid}", async (
    Guid tenantId,
    Guid id,
    UpdateApiKeyRequest request,
    UpdateApiKeyHandler handler,
    CancellationToken ct) =>
{
    try
    {
        var command = new UpdateApiKeyCommand(
            id, tenantId, request.Name, request.Scopes, request.ExpiresAt,
            request.AllowedIps, request.RequestsPerMinute, request.RequestsPerDay);
        var result = await handler.HandleAsync(command, ct);
        return Results.Ok(result);
    }
    catch (ArgumentException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
});

adminApiKeys.MapPost("/{id:guid}/revoke", async (
    Guid tenantId,
    Guid id,
    RevokeApiKeyHandler handler,
    CancellationToken ct) =>
{
    try
    {
        await handler.HandleAsync(new RevokeApiKeyCommand(id, tenantId), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
});

// Permanent: the key row is removed, not just revoked.
adminApiKeys.MapDelete("/{id:guid}", async (
    Guid tenantId,
    Guid id,
    DeleteApiKeyHandler handler,
    CancellationToken ct) =>
{
    try
    {
        await handler.HandleAsync(new DeleteApiKeyCommand(id, tenantId), ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
});

// ── Public: abuse report ──────────────────────────────────────────────────────

app.MapPost("/api/v1/public/reports", async (
    CreateAbuseReportRequest request,
    HttpContext ctx,
    CreateAbuseReportHandler handler,
    CancellationToken ct) =>
{
    var normalizedHost = TenantDomain.NormalizeHost(ctx.Request.Host.Value ?? string.Empty);
    var reporterIp = ctx.Connection.RemoteIpAddress?.ToString();

    try
    {
        var command = new CreateAbuseReportCommand(request.ShortCode, normalizedHost, reporterIp, request.Reason);
        await handler.HandleAsync(command, ct);
        return Results.NoContent();
    }
    catch (InvalidOperationException ex)
    {
        return Results.Problem(ex.Message, statusCode: StatusCodes.Status404NotFound);
    }
}).RequireRateLimiting("public-reports");

app.Run();

static Guid? ResolveTenantId(ClaimsPrincipal user)
{
    // "tenant" is the claim name used by sandbox-idp.klogs.io.
    // "tid" is an alternative convention. When MapInboundClaims = false,
    // "sub" must be referenced by its raw name, not ClaimTypes.NameIdentifier.
    var tid = user.FindFirstValue("tenant")
              ?? user.FindFirstValue("tid")
              ?? user.FindFirstValue("sub");
    return Guid.TryParse(tid, out var id) ? id : null;
}

static Guid? ResolveUserId(ClaimsPrincipal user)
{
    var sub = user.FindFirstValue("sub") ?? user.FindFirstValue(ClaimTypes.NameIdentifier);
    return Guid.TryParse(sub, out var id) ? id : null;
}

// The principal recorded as a link's creator: the signed-in user, or the API key when there is none.
static Guid? ResolveActorId(ClaimsPrincipal user)
    => ResolveUserId(user)
       ?? (Guid.TryParse(user.FindFirstValue("api_key_id"), out var keyId) ? keyId : null);

// The domain a tenant's new link goes on. With a domainId: that domain, if it is one of the
// tenant's active domains or the shared platform domain; an unknown id gives null, never a
// silent fallback. Without one: the tenant's default domain, else the shared platform domain
// (e.g. a Google / GitHub personal tenant has no domain of its own).
static async Task<TenantDomain?> ResolveLinkDomainAsync(
    IDomainRepository domains, ShortenerOptions options, Guid tenantId, Guid? domainId, CancellationToken ct)
{
    if (domainId is { } id)
    {
        if (await domains.GetActiveByIdAsync(id, tenantId, ct) is { } own)
        {
            return own;
        }

        var platform = await GetPlatformDomainAsync(domains, options, ct);
        return platform?.Id == id ? platform : null;
    }

    var tenantDefault = await domains.GetDefaultForTenantAsync(tenantId, ct);
    return tenantDefault ?? await GetPlatformDomainAsync(domains, options, ct);
}

// The shared platform domain (App:DefaultDomain), when configured and active.
static async Task<TenantDomain?> GetPlatformDomainAsync(
    IDomainRepository domains, ShortenerOptions options, CancellationToken ct)
{
    if (string.IsNullOrWhiteSpace(options.DefaultDomain))
    {
        return null;
    }

    var platform = await domains.GetByNormalizedHostAsync(TenantDomain.NormalizeHost(options.DefaultDomain), ct);
    return platform?.Status == Shortener.Domain.Enums.DomainStatus.Active ? platform : null;
}

// Marker for integration tests
public partial class Program;
