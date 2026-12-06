using FluentValidation.TestHelper;
using StableFit.Application.Gyms.Queries.GetNearbyGyms;

namespace StableFit.UnitTests.Application.Gyms.Queries.GetNearbyGyms;

public class GetNearbyGymsQueryValidatorTests
{
    private readonly GetNearbyGymsQueryValidator _validator = new();

    private static GetNearbyGymsQuery Query(double lat = 44.4268, double lng = 26.1025, int radius = 2000) =>
        new() { Latitude = lat, Longitude = lng, RadiusMeters = radius };

    [Theory]
    [InlineData(44.4268, 26.1025, 2000)]
    [InlineData(-90, -180, 100)]  // inclusive lower bounds
    [InlineData(90, 180, 10000)]  // inclusive upper bounds
    public void Validate_ValidQuery_ShouldNotHaveAnyErrors(double lat, double lng, int radius)
    {
        var result = _validator.TestValidate(Query(lat, lng, radius));
        result.ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(-90.1)]
    [InlineData(90.1)]
    public void Validate_LatitudeOutOfRange_ShouldHaveValidationError(double lat)
    {
        var result = _validator.TestValidate(Query(lat: lat));
        result.ShouldHaveValidationErrorFor(x => x.Latitude);
    }

    [Theory]
    [InlineData(-180.1)]
    [InlineData(180.1)]
    public void Validate_LongitudeOutOfRange_ShouldHaveValidationError(double lng)
    {
        var result = _validator.TestValidate(Query(lng: lng));
        result.ShouldHaveValidationErrorFor(x => x.Longitude);
    }

    [Theory]
    [InlineData(99)]
    [InlineData(10001)]
    [InlineData(0)]
    public void Validate_RadiusOutOfRange_ShouldHaveValidationError(int radius)
    {
        var result = _validator.TestValidate(Query(radius: radius));
        result.ShouldHaveValidationErrorFor(x => x.RadiusMeters)
            .WithErrorMessage("Radius must be between 100 and 10000 metres.");
    }
}
