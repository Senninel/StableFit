using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using StableFit.Application.Exceptions;
using StableFit.Application.Gyms.DTOs;
using StableFit.Application.Interfaces;
using StableFit.Infrastructure.Settings;

namespace StableFit.Infrastructure.Services;

/// <summary>
/// Finds gyms around a point with the OpenStreetMap Overpass API. Public Overpass servers are
/// often overloaded, so the configured servers are tried in order (failover): the next one is
/// tried after a 5xx/429, a timeout, a network error, or a 200 whose body is not a usable
/// Overpass answer (an HTML error page, or JSON with a "runtime error" remark).
/// When every server fails, a <see cref="ServiceUnavailableException"/> becomes a 503.
/// </summary>
public sealed class OverpassService : IOverpassService
{
    private readonly HttpClient _httpClient;
    private readonly OverpassSettings _settings;
    private readonly ILogger<OverpassService> _logger;

    public OverpassService(
        HttpClient httpClient,
        IOptions<OverpassSettings> settings,
        ILogger<OverpassService> logger)
    {
        _httpClient = httpClient;
        _settings = settings.Value;
        _logger = logger;
    }

    public async Task<IReadOnlyList<GymDto>> GetNearbyGymsAsync(
        double latitude,
        double longitude,
        int radiusMeters,
        CancellationToken cancellationToken = default)
    {
        var query = BuildQuery(latitude, longitude, radiusMeters);

        // Two clocks: one for the whole search, one per server (linked, so either ends an attempt).
        using var total = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        total.CancelAfter(_settings.TotalTimeout);

        foreach (var endpoint in _settings.Endpoints)
        {
            if (total.IsCancellationRequested)
                break;

            using var attempt = CancellationTokenSource.CreateLinkedTokenSource(total.Token);
            attempt.CancelAfter(_settings.PerServerTimeout);

            try
            {
                var elements = await QueryAsync(endpoint, query, attempt.Token);
                if (elements is not null)
                    return ToGyms(elements);
            }
            catch (OperationCanceledException ex) when (!cancellationToken.IsCancellationRequested)
            {
                // Our own timeout, not the caller giving up: try the next server.
                _logger.LogWarning(ex, "Overpass server {Endpoint} timed out.", endpoint);
            }
            catch (HttpRequestException ex)
            {
                _logger.LogWarning(ex, "Overpass server {Endpoint} could not be reached.", endpoint);
            }
        }

        // The caller (the browser) gave up: let the cancellation propagate, it is not a 503.
        cancellationToken.ThrowIfCancellationRequested();

        throw new ServiceUnavailableException(
            "The gym search service (OpenStreetMap Overpass) is not available right now. Try again in a minute.");
    }

    /// <summary>Elements from one server, or null when its answer is not usable.</summary>
    private async Task<List<OverpassElement>?> QueryAsync(
        string endpoint, string query, CancellationToken cancellationToken)
    {
        using var content = new StringContent(
            $"data={Uri.EscapeDataString(query)}", Encoding.UTF8, "application/x-www-form-urlencoded");
        using var response = await _httpClient.PostAsync(endpoint, content, cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogWarning("Overpass server {Endpoint} answered {Status}.", endpoint, (int)response.StatusCode);
            return null;
        }

        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        var elements = ParseElements(body, out var problem);
        if (elements is null)
            _logger.LogWarning("Overpass server {Endpoint} answered 200 without usable data: {Problem}", endpoint, problem);
        return elements;
    }

    /// <summary>
    /// A 200 is only a success if the body is Overpass JSON with an "elements" array and no
    /// runtime error. Busy mirrors answer 200 with an HTML page; a query that hits [timeout:25]
    /// answers 200 JSON with empty elements and a "runtime error" remark. Caching either as
    /// "no gyms here" would be wrong.
    /// </summary>
    private static List<OverpassElement>? ParseElements(string body, out string? problem)
    {
        OverpassResponse? result;
        try
        {
            result = JsonSerializer.Deserialize<OverpassResponse>(body);
        }
        catch (JsonException)
        {
            problem = "not JSON";
            return null;
        }

        if (result?.Elements is null)
        {
            problem = "no elements array";
            return null;
        }

        if (result.Remark?.Contains("error", StringComparison.OrdinalIgnoreCase) == true)
        {
            problem = result.Remark;
            return null;
        }

        problem = null;
        return result.Elements;
    }

    private static List<GymDto> ToGyms(List<OverpassElement> elements) =>
        elements
            .Where(e => !string.IsNullOrWhiteSpace(e.Tags?.Name))
            .Select(ToGymDto)
            .ToList();

    // InvariantCulture: on a ro-RO machine 44.4268 would otherwise be written "44,4268".
    private static string BuildQuery(double lat, double lng, int radius) =>
        string.Create(CultureInfo.InvariantCulture, $"""
         [out:json][timeout:25];
         (
           node["leisure"="fitness_centre"](around:{radius},{lat},{lng});
           way["leisure"="fitness_centre"](around:{radius},{lat},{lng});
           node["amenity"="gym"](around:{radius},{lat},{lng});
           way["amenity"="gym"](around:{radius},{lat},{lng});
         );
         out center;
         """);

    private static GymDto ToGymDto(OverpassElement element)
    {
        var tags = element.Tags!;
        var lat = element.Type == "way" ? element.Center?.Lat ?? 0 : element.Lat;
        var lon = element.Type == "way" ? element.Center?.Lon ?? 0 : element.Lon;

        return new GymDto
        {
            Name = tags.Name!,
            Address = BuildAddress(tags),
            Latitude = lat,
            Longitude = lon,
            OpeningHours = tags.OpeningHours,
            Website = tags.Website
        };
    }

    private static string BuildAddress(OverpassTags tags)
    {
        var parts = new List<string>();

        if (!string.IsNullOrWhiteSpace(tags.Street))
        {
            var line = string.IsNullOrWhiteSpace(tags.HouseNumber)
                ? tags.Street
                : $"{tags.Street} {tags.HouseNumber}";
            parts.Add(line);
        }

        if (!string.IsNullOrWhiteSpace(tags.City))
            parts.Add(tags.City);

        return string.Join(", ", parts);
    }

    private sealed class OverpassResponse
    {
        // No default: a missing "elements" must stay null so it is not mistaken for "no gyms".
        [JsonPropertyName("elements")]
        public List<OverpassElement>? Elements { get; init; }

        [JsonPropertyName("remark")]
        public string? Remark { get; init; }
    }

    private sealed class OverpassElement
    {
        [JsonPropertyName("type")]
        public string Type { get; init; } = string.Empty;

        [JsonPropertyName("lat")]
        public double Lat { get; init; }

        [JsonPropertyName("lon")]
        public double Lon { get; init; }

        [JsonPropertyName("center")]
        public OverpassCenter? Center { get; init; }

        [JsonPropertyName("tags")]
        public OverpassTags? Tags { get; init; }
    }

    private sealed class OverpassCenter
    {
        [JsonPropertyName("lat")]
        public double Lat { get; init; }

        [JsonPropertyName("lon")]
        public double Lon { get; init; }
    }

    private sealed class OverpassTags
    {
        [JsonPropertyName("name")]
        public string? Name { get; init; }

        [JsonPropertyName("addr:street")]
        public string? Street { get; init; }

        [JsonPropertyName("addr:housenumber")]
        public string? HouseNumber { get; init; }

        [JsonPropertyName("addr:city")]
        public string? City { get; init; }

        [JsonPropertyName("opening_hours")]
        public string? OpeningHours { get; init; }

        [JsonPropertyName("website")]
        public string? Website { get; init; }
    }
}
