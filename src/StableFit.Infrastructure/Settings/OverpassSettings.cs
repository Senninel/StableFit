namespace StableFit.Infrastructure.Settings;

/// <summary>
/// Strongly-typed binding for the "Overpass" configuration section: the Overpass API servers
/// to try, in order, and the time budgets. The endpoint list lives only in appsettings.json:
/// a default list here would be appended to, not replaced, by the configuration binder.
/// </summary>
public sealed class OverpassSettings
{
    public const string SectionName = "Overpass";

    /// <summary>Absolute interpreter URLs, tried in this order.</summary>
    public string[] Endpoints { get; init; } = [];

    /// <summary>How long one server may take before the next one is tried.</summary>
    public TimeSpan PerServerTimeout { get; init; } = TimeSpan.FromSeconds(35);

    /// <summary>Upper bound for one search across all servers.</summary>
    public TimeSpan TotalTimeout { get; init; } = TimeSpan.FromSeconds(60);

    /// <summary>True when every endpoint is an absolute http(s) URL and there is at least one.</summary>
    public bool HasValidEndpoints() =>
        Endpoints.Length > 0 && Endpoints.All(e =>
            Uri.TryCreate(e, UriKind.Absolute, out var uri)
            && (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp));
}
