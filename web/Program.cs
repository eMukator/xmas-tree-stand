using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.AspNetCore.StaticFiles;

// Xmas Tree Stand Studio – server jen dorucuje staticke soubory.
// Veskera geometrie se pocita v prohlizeci (WebAssembly), server nic negeneruje.

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddResponseCompression(o =>
{
    o.EnableForHttps = true;
    o.Providers.Add<BrotliCompressionProvider>();
    o.Providers.Add<GzipCompressionProvider>();
    o.MimeTypes = ResponseCompressionDefaults.MimeTypes.Concat(["application/wasm", "image/svg+xml"]);
});

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}
app.UseHttpsRedirection();
app.UseResponseCompression();

// Bezpecnostni hlavicky. 'wasm-unsafe-eval' je nutne pro geometricke jadro (WebAssembly).
app.Use(async (ctx, next) =>
{
    var h = ctx.Response.Headers;
    h["X-Content-Type-Options"] = "nosniff";
    h["Referrer-Policy"] = "strict-origin-when-cross-origin";
    h["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    h["Content-Security-Policy"] =
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; " +
        "img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; " +
        "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";
    await next();
});

var types = new FileExtensionContentTypeProvider();
types.Mappings[".wasm"] = "application/wasm";
types.Mappings[".mjs"] = "text/javascript";

app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    ContentTypeProvider = types,
    OnPrepareResponse = ctx =>
    {
        var path = ctx.Context.Request.Path.Value ?? "";
        // knihovny se nemeni -> dlouha cache; HTML/JS aplikace vzdy overit
        ctx.Context.Response.Headers.CacheControl = path.StartsWith("/lib/", StringComparison.OrdinalIgnoreCase)
            ? "public, max-age=2592000, immutable"
            : "no-cache";
    }
});

app.MapGet("/healthz", () => Results.Text("ok"));

app.Run();
