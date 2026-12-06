using Microsoft.Extensions.Caching.Memory;
using StableFit.Application.Common;
using StableFit.Application.Gyms.DTOs;
using StableFit.Application.Interfaces;

namespace StableFit.Infrastructure.Services;

/// <summary>
/// Remembers Overpass answers in memory for 24 hours (the decorator pattern: same interface,
/// wraps the real <see cref="OverpassService"/>). Gyms rarely change, and a cached answer
/// comes back in milliseconds instead of up to a minute from a busy public server.
///
/// The cache key is the point rounded to 3 decimals (about 110 m) plus the radius, so nearby
/// callers share one entry. Rounding moves the centre by up to ~80 m, so Overpass is asked for
/// a circle <see cref="SearchMarginMeters"/> larger around the rounded point (it always covers
/// the caller's real circle), and every answer is then filtered against the caller's exact
/// position and requested radius: no gym past the radius, none missing just inside it.
/// Only successful answers are stored: an exception (e.g. the 503) passes through uncached.
/// </summary>
public sealed class CachedOverpassService : IOverpassService
{
    public static readonly TimeSpan CacheDuration = TimeSpan.FromHours(24);

    /// <summary>
    /// Extra search radius around the rounded point. Rounding to 3 decimals shifts latitude
    /// and longitude by at most 0.0005° each, about 56 m north-south plus at most 56 m east-west:
    /// under 80 m in total, so 100 m is enough.
    /// </summary>
    public const int SearchMarginMeters = 100;

    private const int CoordinateDecimals = 3;

    private readonly IOverpassService _inner;
    private readonly IMemoryCache _cache;

    public CachedOverpassService(IOverpassService inner, IMemoryCache cache)
    {
        _inner = inner;
        _cache = cache;
    }

    public async Task<IReadOnlyList<GymDto>> GetNearbyGymsAsync(
        double latitude,
        double longitude,
        int radiusMeters,
        CancellationToken cancellationToken = default)
    {
        var lat = Math.Round(latitude, CoordinateDecimals);
        var lng = Math.Round(longitude, CoordinateDecimals);
        // A tuple key: no string formatting, so no culture (comma vs dot) issues.
        var key = (nameof(CachedOverpassService), lat, lng, radiusMeters);

        if (!_cache.TryGetValue(key, out IReadOnlyList<GymDto>? area) || area is null)
        {
            area = await _inner.GetNearbyGymsAsync(lat, lng, radiusMeters + SearchMarginMeters, cancellationToken);
            _cache.Set(key, area, CacheDuration);
        }

        // The cached circle is a little bigger and centred on the rounded point: keep only
        // what is really within the requested radius of this caller.
        return area
            .Where(g => GeoDistance.HaversineMeters(latitude, longitude, g.Latitude, g.Longitude) <= radiusMeters)
            .ToList();
    }
}
