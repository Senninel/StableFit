namespace StableFit.Application.Common;

/// <summary>
/// Distance between two points on Earth from their latitude and longitude (haversine formula,
/// Earth as a sphere of radius 6371 km). One shared copy for every feature that measures
/// distance (matching: gym proximity; gyms: the search radius), so they always agree.
/// </summary>
public static class GeoDistance
{
    private const double EarthRadiusKm = 6371;

    public static double HaversineKm(double lat1, double lon1, double lat2, double lon2)
    {
        var dLat = (lat2 - lat1) * Math.PI / 180;
        var dLon = (lon2 - lon1) * Math.PI / 180;
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
              + Math.Cos(lat1 * Math.PI / 180) * Math.Cos(lat2 * Math.PI / 180)
              * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        return EarthRadiusKm * 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
    }

    public static double HaversineMeters(double lat1, double lon1, double lat2, double lon2) =>
        HaversineKm(lat1, lon1, lat2, lon2) * 1000;
}
