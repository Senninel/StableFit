using FluentAssertions;
using Microsoft.Extensions.Caching.Memory;
using NSubstitute;
using StableFit.Application.Exceptions;
using StableFit.Application.Gyms.DTOs;
using StableFit.Application.Interfaces;
using StableFit.Infrastructure.Services;

namespace StableFit.UnitTests.Infrastructure.Services;

public sealed class CachedOverpassServiceTests : IDisposable
{
    // One degree of latitude on the 6371 km sphere used by GeoDistance.
    private const double MetersPerDegreeLat = 6371000 * Math.PI / 180;

    private readonly IOverpassService _inner = Substitute.For<IOverpassService>();
    private readonly MemoryCache _cache = new(new MemoryCacheOptions());
    private readonly CachedOverpassService _sut;

    private static readonly IReadOnlyList<GymDto> Gyms =
        [new GymDto { Name = "Sala Atletic", Latitude = 44.43, Longitude = 26.10 }];

    public CachedOverpassServiceTests()
    {
        _sut = new CachedOverpassService(_inner, _cache);
        Returns(Gyms);
    }

    public void Dispose() => _cache.Dispose();

    private void Returns(IReadOnlyList<GymDto> gyms) =>
        _inner.GetNearbyGymsAsync(Arg.Any<double>(), Arg.Any<double>(), Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(gyms);

    private Task<IReadOnlyList<GymDto>> InnerCalls(int times) =>
        _inner.Received(times).GetNearbyGymsAsync(
            Arg.Any<double>(), Arg.Any<double>(), Arg.Any<int>(), Arg.Any<CancellationToken>());

    /// <summary>A gym straight north of a point, at the given distance.</summary>
    private static GymDto GymNorthOf(double lat, double lng, double meters, string name) =>
        new() { Name = name, Latitude = lat + meters / MetersPerDegreeLat, Longitude = lng };

    [Fact]
    public async Task GetNearbyGymsAsync_SameRoundedPointTwice_SecondCallSkipsHttp()
    {
        var first = await _sut.GetNearbyGymsAsync(44.42681, 26.10249, 2000);
        var second = await _sut.GetNearbyGymsAsync(44.42684, 26.10244, 2000); // same 3-decimal point (44.427, 26.102)

        second.Should().BeEquivalentTo(first);
        await InnerCalls(1);
    }

    [Fact]
    public async Task GetNearbyGymsAsync_QueriesTheRoundedPointWithAMargin()
    {
        await _sut.GetNearbyGymsAsync(44.42681, 26.10249, 2000);

        await _inner.Received(1).GetNearbyGymsAsync(
            44.427, 26.102, 2000 + CachedOverpassService.SearchMarginMeters, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task GetNearbyGymsAsync_GymJustInsideTheRadius_IsKept()
    {
        Returns([GymNorthOf(44.4268, 26.1025, 990, "Inside")]);

        var gyms = await _sut.GetNearbyGymsAsync(44.4268, 26.1025, 1000);

        gyms.Select(g => g.Name).Should().Equal("Inside");
    }

    [Fact]
    public async Task GetNearbyGymsAsync_GymJustOutsideTheRadius_IsDropped()
    {
        // Overpass returns it (it is inside the larger circle around the rounded point)…
        Returns([
            GymNorthOf(44.4268, 26.1025, 990, "Inside"),
            GymNorthOf(44.4268, 26.1025, 1010, "Outside")
        ]);

        var gyms = await _sut.GetNearbyGymsAsync(44.4268, 26.1025, 1000);

        // …but it is 1010 m from the caller, past the 1000 m they asked for.
        gyms.Select(g => g.Name).Should().Equal("Inside");
    }

    [Fact]
    public async Task GetNearbyGymsAsync_TwoNearbyCallers_ShareOneEntryButEachGetsTheirOwnCircle()
    {
        // Both round to (44.427, 26.102), so they share the cache entry.
        const double aLat = 44.42681, aLng = 26.10249;
        const double bLat = 44.42719, bLng = 26.10201;
        // 495 m south of A: inside A's 500 m circle; B is ~42 m further north, so ~537 m away.
        Returns([GymNorthOf(aLat, aLng, -495, "South")]);

        var forA = await _sut.GetNearbyGymsAsync(aLat, aLng, 500);
        var forB = await _sut.GetNearbyGymsAsync(bLat, bLng, 500);

        forA.Select(g => g.Name).Should().Equal("South");
        forB.Should().BeEmpty();
        await InnerCalls(1);
    }

    [Theory]
    [InlineData(44.4268, 26.1025, 3000)] // other radius
    [InlineData(44.4300, 26.1025, 2000)] // other point
    public async Task GetNearbyGymsAsync_DifferentKey_CallsServiceAgain(double lat, double lng, int radius)
    {
        await _sut.GetNearbyGymsAsync(44.4268, 26.1025, 2000);
        await _sut.GetNearbyGymsAsync(lat, lng, radius);

        await InnerCalls(2);
    }

    [Fact]
    public async Task GetNearbyGymsAsync_ServiceFails_NothingIsCachedAndNextCallRetries()
    {
        _inner.GetNearbyGymsAsync(Arg.Any<double>(), Arg.Any<double>(), Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(
                _ => throw new ServiceUnavailableException("down"),
                _ => Gyms);

        var failing = () => _sut.GetNearbyGymsAsync(44.4268, 26.1025, 2000);
        await failing.Should().ThrowAsync<ServiceUnavailableException>();

        var gyms = await _sut.GetNearbyGymsAsync(44.4268, 26.1025, 2000);

        gyms.Should().BeEquivalentTo(Gyms);
        await InnerCalls(2);
    }
}
