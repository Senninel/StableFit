using StableFit.Domain.Enums;

namespace StableFit.Application.UserProfiles.Common;

/// <summary>
/// The optional fitness details of a profile, shared by the create and update commands so both
/// are validated by the same rules (<see cref="UserProfileDetailsValidator"/>).
/// </summary>
public interface IUserProfileDetails
{
    string? Bio { get; }
    FitnessGoal? Goal { get; }
    List<DayOfWeek>? ScheduleDays { get; }
    int? AgeYears { get; }
    double? WeightKg { get; }
    int? HeightCm { get; }
    BiologicalSex? BiologicalSex { get; }
    int? DailyCalorieTarget { get; }
}
