using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using StableFit.Application.Interfaces;
using StableFit.Application.Matching.Interfaces;
using StableFit.Infrastructure.Identity;
using StableFit.Infrastructure.Persistence;
using StableFit.Infrastructure.Persistence.Repositories;
using StableFit.Infrastructure.Services;
using StableFit.Infrastructure.Services.Matching;
using StableFit.Infrastructure.Settings;

namespace StableFit.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = GetConnectionString(configuration);

        services.AddDbContext<StableFitDbContext>(options =>
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.EnableRetryOnFailure(maxRetryCount: 3);
            }));

        services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<StableFitDbContext>());
        services.AddScoped<IUserProfileRepository, UserProfileRepository>();
        services.AddScoped<INutritionEntryRepository, NutritionEntryRepository>();

        services.AddIdentityCore<AppUser>(options =>
            {
                options.Password.RequireDigit = true;
                options.Password.RequiredLength = 8;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;
                options.User.RequireUniqueEmail = true;
            })
            .AddRoles<IdentityRole>()
            .AddEntityFrameworkStores<StableFitDbContext>();

        services.AddScoped<IIdentityService, IdentityService>();
        services.AddScoped<ITokenService, TokenService>();

        // Matching (Weeks 5-6)
        services.AddOptions<MatchingRunOptions>();
        services.AddScoped<IMatchingRunBuilder, MatchingRunBuilder>();

        // Overpass API (OpenStreetMap gyms), no API key. Servers and time budgets come from the
        // "Overpass" section; startup fails if the endpoint list is empty or not absolute URLs.
        services.AddOptions<OverpassSettings>()
            .Bind(configuration.GetSection(OverpassSettings.SectionName))
            .Validate(s => s.HasValidEndpoints(),
                "Overpass:Endpoints must list at least one absolute http(s) URL.")
            .ValidateOnStart();

        // The typed client is the concrete OverpassService (it sends to full endpoint URLs, so no
        // BaseAddress). Its own timeout is off: OverpassService enforces the per-server and
        // total budgets itself, and a 30 s HttpClient timeout would cut a 35 s budget short.
        services.AddHttpClient<OverpassService>(client =>
        {
            client.Timeout = Timeout.InfiniteTimeSpan;
            client.DefaultRequestHeaders.UserAgent.ParseAdd("StableFit/1.0 (thesis project)");
        });

        // Callers get the caching wrapper around it (scoped, like the typed client it wraps).
        services.AddMemoryCache();
        services.AddScoped<IOverpassService>(sp => new CachedOverpassService(
            sp.GetRequiredService<OverpassService>(),
            sp.GetRequiredService<IMemoryCache>()));

        // Spoonacular food API (Weeks 9-10)
        var spoonacularApiKey = configuration["SPOONACULAR_API_KEY"]
            ?? configuration["Spoonacular:ApiKey"]
            ?? string.Empty;
        var spoonacularBaseUrl = RequiredSetting(configuration, "Spoonacular:BaseUrl");

        services.AddHttpClient<INutritionApiService, SpoonacularService>(client =>
        {
            client.BaseAddress = new Uri(spoonacularBaseUrl);
            client.DefaultRequestHeaders.Add("x-api-key", spoonacularApiKey);
        });

        // AI microservice HTTP client (Weeks 8-9)
        var aiBaseUrl = configuration["AI_SERVICE_URL"]
            ?? RequiredSetting(configuration, "AiService:BaseUrl");

        services.AddHttpClient<IAiAnalysisService, AiAnalysisService>(client =>
        {
            client.BaseAddress = new Uri(aiBaseUrl);
            client.Timeout = TimeSpan.FromMinutes(2);
        });

        // Register Infrastructure-layer MediatR handlers (query/command handlers that
        // need direct DbContext access and live in Infrastructure, not Application).
        services.AddMediatR(cfg =>
            cfg.RegisterServicesFromAssembly(typeof(DependencyInjection).Assembly));

        // Bind the Jwt configuration section to a strongly-typed options object.
        // Both AddJwtAuthentication and TokenService consume IOptions<JwtSettings>
        // rather than reading IConfiguration directly, which avoids S6781.
        services.Configure<JwtSettings>(configuration.GetSection(JwtSettings.SectionName));

        AddJwtAuthentication(services);

        // Must be registered AFTER AddJwtAuthentication so Configure() runs after the
        // AddJwtBearer lambda (which replaces TokenValidationParameters), not before.
        services.AddSingleton<IConfigureOptions<JwtBearerOptions>, JwtBearerOptionsSetup>();

        return services;
    }

    private static void AddJwtAuthentication(IServiceCollection services)
    {
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                // Prevent .NET 8+ from rewriting our claims (sub -> NameIdentifier)
                options.MapInboundClaims = false;

                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    // Use short claim names (sub, email) instead of ClaimTypes URIs
                    NameClaimType = "unique_name",
                    RoleClaimType = "role"
                    // ValidIssuer, ValidAudience and IssuerSigningKey are set by
                    // JwtBearerOptionsSetup (registered as IConfigureOptions<JwtBearerOptions>)
                };

                // Read token from HttpOnly cookie instead of Authorization header
                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = context =>
                    {
                        context.Token = context.Request.Cookies["sf_access_token"];
                        return Task.CompletedTask;
                    }
                };
            });
    }

    private static string GetConnectionString(IConfiguration configuration)
    {
        var configuredConnectionString = configuration.GetConnectionString("StableFit");

        var host = configuration["POSTGRES_HOST"];
        var portRaw = configuration["POSTGRES_PORT"];
        var dbName = configuration["POSTGRES_DB"];
        var user = configuration["POSTGRES_USER"];
        var password = configuration["POSTGRES_PASSWORD"];

        var hasEnvDbConfig = !string.IsNullOrWhiteSpace(host)
                             && !string.IsNullOrWhiteSpace(portRaw)
                             && !string.IsNullOrWhiteSpace(dbName)
                             && !string.IsNullOrWhiteSpace(user)
                             && !string.IsNullOrWhiteSpace(password);

        if (hasEnvDbConfig)
        {
            _ = int.TryParse(portRaw, out var port);

            var csb = new NpgsqlConnectionStringBuilder
            {
                Host = host,
                Port = port == 0 ? 5432 : port,
                Database = dbName,
                Username = user,
                Password = password
            };

            return csb.ConnectionString;
        }

        if (!string.IsNullOrWhiteSpace(configuredConnectionString))
            return configuredConnectionString;

        throw new InvalidOperationException(
            "Database is not configured. Set POSTGRES_HOST/PORT/DB/USER/PASSWORD env vars or configure ConnectionStrings:StableFit.");
    }

    /// <summary>Reads a setting that appsettings.json always provides (base URLs live there, not in code).</summary>
    private static string RequiredSetting(IConfiguration configuration, string key) =>
        configuration[key] is { Length: > 0 } value
            ? value
            : throw new InvalidOperationException($"Setting '{key}' is not configured (see appsettings.json).");
}
