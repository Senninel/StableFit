using FluentAssertions;
using Microsoft.Extensions.Caching.Memory;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using StableFit.Application.Exceptions;
using StableFit.Application.Gyms.DTOs;
using StableFit.Application.Interfaces;
using StableFit.Infrastructure.Services;

namespace StableFit.UnitTests.Infrastructure.Services;

public sealed class CachedOverpassServiceTests : IDisposable
{
    private readonly IOverpassService _inner = Substitute.For<IOverpassService>();
    private readonly MemoryCache _cache = new(new MemoryCacheOptions());
    private readonly CachedOverpassService _sut;

    private static readonly IReadOnlyList<GymDto> Gyms =
        [new GymDto { Name = "Sala Atletic", Latitude = 44.43, Longitude = 26.10 }];

    public CachedOverpassServiceTests()
    {
        _sut = new CachedOverpassService(_inner, _cache);
        _inner.GetNearbyGymsAsync(Arg.Any<double>(), Arg.Any<double>(), Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(Gyms);
    }

    public void Dispose() => _cache.Dispose();

    [Fact]
    public async Task GetNearbyGymsAsync_SameRoundedPointTwice_SecondCallSkipsHttp()
    {
        var first = await _sut.GetNearbyGymsAsync(44.42681, 26.10249, 2000);
        var second = await _sut.GetNearbyGymsAsync(44.42684, 26.10244, 2000); // same 3-decimal point (44.427, 26.102)

        second.Should().BeSameAs(first);
        await _inner.Received(1).GetNearbyGymsAsync(
            Arg.Any<double>(), Arg.Any<double>(), Arg.Any<int>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task GetNearbyGymsAsync_QueriesTheRoundedPoint()
    {
        await _sut.GetNearbyGymsAsync(44.42681, 26.10249, 2000);

        await _inner.Received(1).GetNearbyGymsAsync(44.427, 26.102, 2000, Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(44.4268, 26.1025, 3000)] // other radius
    [InlineData(44.4300, 26.1025, 2000)] // other point
    public async Task GetNearbyGymsAsync_DifferentKey_CallsServiceAgain(double lat, double lng, int radius)
    {
        await _sut.GetNearbyGymsAsync(44.4268, 26.1025, 2000);
        await _sut.GetNearbyGymsAsync(lat, lng, radius);

        await _inner.Received(2).GetNearbyGymsAsync(
            Arg.Any<double>(), Arg.Any<double>(), Arg.Any<int>(), Arg.Any<CancellationToken>());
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

        gyms.Should().BeSameAs(Gyms);
        await _inner.Received(2).GetNearbyGymsAsync(
            Arg.Any<double>(), Arg.Any<double>(), Arg.Any<int>(), Arg.Any<CancellationToken>());
    }
}
