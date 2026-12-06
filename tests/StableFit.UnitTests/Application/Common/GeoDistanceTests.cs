using FluentAssertions;
using StableFit.Application.Common;

namespace StableFit.UnitTests.Application.Common;

public class GeoDistanceTests
{
    [Fact]
    public void HaversineKm_SamePoint_IsZero()
    {
        GeoDistance.HaversineKm(44.4268, 26.1025, 44.4268, 26.1025).Should().Be(0);
    }

    [Fact]
    public void HaversineKm_OneDegreeOfLatitude_IsAbout111Km()
    {
        // 2π × 6371 / 360 = 111.195 km
        GeoDistance.HaversineKm(45, 25, 46, 25).Should().BeApproximately(111.195, 0.001);
    }

    [Fact]
    public void HaversineKm_BucharestToBrasov_IsAbout141Km()
    {
        GeoDistance.HaversineKm(44.4268, 26.1025, 45.6427, 25.5887).Should().BeApproximately(141, 1);
    }

    [Fact]
    public void HaversineKm_IsSymmetric()
    {
        var there = GeoDistance.HaversineKm(44.4268, 26.1025, 45.6427, 25.5887);
        var back = GeoDistance.HaversineKm(45.6427, 25.5887, 44.4268, 26.1025);

        there.Should().BeApproximately(back, 1e-9);
    }

    [Fact]
    public void HaversineMeters_IsKilometresTimesOneThousand()
    {
        GeoDistance.HaversineMeters(45, 25, 45.001, 25)
            .Should().BeApproximately(GeoDistance.HaversineKm(45, 25, 45.001, 25) * 1000, 1e-9);
    }
}
