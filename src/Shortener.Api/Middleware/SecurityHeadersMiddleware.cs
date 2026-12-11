namespace Shortener.Api.Middleware;

internal sealed class SecurityHeadersMiddleware(RequestDelegate next)
{
    private const string DocsCsp =
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; " +
        "frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

    public async Task InvokeAsync(HttpContext ctx)
    {
        var headers = ctx.Response.Headers;

        headers["X-Content-Type-Options"] = "nosniff";
        headers["X-Frame-Options"] = "DENY";
        headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";

        // HSTS — only meaningful over TLS; skip in local dev
        if (ctx.Request.IsHttps)
        {
            headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
        }

        // JSON-only API: tight CSP. The Scalar developer reference is an HTML page
        // served from this origin, so it gets a policy that lets its bundled script,
        // inline config and styles run and lets "Try it" call this same API.
        headers["Content-Security-Policy"] =
            ctx.Request.Path.StartsWithSegments(OpenApi.OpenApiSetup.DocsPath)
                ? DocsCsp
                : "default-src 'none'; frame-ancestors 'none'";

        await next(ctx);
    }
}
