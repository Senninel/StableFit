using FluentValidation;

namespace StableFit.Application.Gyms.Queries.GetNearbyGyms;

/// <summary>
/// Rules for GET /api/gyms/nearby. Runs in ValidationBehavior before the handler, so a bad
/// request becomes a 400 ValidationProblemDetails (field → messages) instead of a plain string.
/// </summary>
public sealed class GetNearbyGymsQueryValidator : AbstractValidator<GetNearbyGymsQuery>
{
    public const int MinRadiusMeters = 100;
    public const int MaxRadiusMeters = 10_000;

    public GetNearbyGymsQueryValidator()
    {
        RuleFor(x => x.Latitude)
            .InclusiveBetween(-90, 90).WithMessage("Latitude must be between -90 and 90.");

        RuleFor(x => x.Longitude)
            .InclusiveBetween(-180, 180).WithMessage("Longitude must be between -180 and 180.");

        RuleFor(x => x.RadiusMeters)
            .InclusiveBetween(MinRadiusMeters, MaxRadiusMeters)
            .WithMessage($"Radius must be between {MinRadiusMeters} and {MaxRadiusMeters} metres.");
    }
}
