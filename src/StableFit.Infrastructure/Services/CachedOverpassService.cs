using Microsoft.Extensions.Caching.Memory;
using StableFit.Application.Gyms.DTOs;
using StableFit.Application.Interfaces;

namespace StableFit.Infrastructure.Services;

/// <summary>
/// Remembers Overpass answers in memory for 24 hours (the decorator pattern: same interface,
/// wraps the real <see cref="OverpassService"/>). Gyms rarely change, and a cached answer
/// comes back in milliseconds instead of up to a minute from a busy public server.
/// Coordinates are rounded to 3 decimals (about 110 m), so nearby searches share an entry;
/// the rounded point is also what gets queried, so the cached list matches its key exactly.
/// Only successful answers are stored: an exception (e.g. the 503) passes through uncached.
/// </summary>
public sealed class CachedOverpassService : IOverpassService
{
    public static readonly TimeSpan CacheDuration = TimeSpan.FromHours(24);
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

        if (_cache.TryGetValue(key, out IReadOnlyList<GymDto>? cached) && cached is not null)
            return cached;

        var gyms = await _inner.GetNearbyGymsAsync(lat, lng, radiusMeters, cancellationToken);
        _cache.Set(key, gyms, CacheDuration);
        return gyms;
    }
}
