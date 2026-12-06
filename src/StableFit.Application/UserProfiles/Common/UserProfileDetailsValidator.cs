using FluentValidation;

namespace StableFit.Application.UserProfiles.Common;

/// <summary>
/// Rules for the optional profile details; each applies only when the value is present.
/// Included by the create and update validators. Internal so the assembly scan does not
/// register it as a validator of its own.
/// </summary>
internal sealed class UserProfileDetailsValidator : AbstractValidator<IUserProfileDetails>
{
    public UserProfileDetailsValidator()
    {
        RuleFor(x => x.Bio)
            .MaximumLength(500)
            .When(x => x.Bio is not null);

        // Enums arrive as integers, so an undefined value (e.g. 99) would otherwise be stored.
        RuleFor(x => x.Goal).IsInEnum();
        RuleFor(x => x.BiologicalSex).IsInEnum();
        RuleForEach(x => x.ScheduleDays).IsInEnum();

        RuleFor(x => x.AgeYears)
            .InclusiveBetween(10, 120)
            .When(x => x.AgeYears is not null);

        RuleFor(x => x.WeightKg)
            .InclusiveBetween(20.0, 500.0)
            .When(x => x.WeightKg is not null);

        RuleFor(x => x.HeightCm)
            .InclusiveBetween(50, 300)
            .When(x => x.HeightCm is not null);

        RuleFor(x => x.DailyCalorieTarget)
            .InclusiveBetween(500, 10000)
            .When(x => x.DailyCalorieTarget is not null);
    }
}
