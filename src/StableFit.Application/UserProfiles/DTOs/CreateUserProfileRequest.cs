using StableFit.Domain.Enums;

namespace StableFit.Application.UserProfiles.DTOs;

/// <summary>
/// Body of POST /api/user-profiles. Username, name and email are required; the fitness details
/// are optional, so onboarding can create the whole profile in one call.
/// </summary>
public sealed record CreateUserProfileRequest(
    string Username,
    string Name,
    string Email,
    string? Bio = null,
    FitnessGoal? Goal = null,
    List<DayOfWeek>? ScheduleDays = null,
    int? AgeYears = null,
    double? WeightKg = null,
    int? HeightCm = null,
    BiologicalSex? BiologicalSex = null,
    int? DailyCalorieTarget = null);
