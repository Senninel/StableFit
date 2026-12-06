using MediatR;
using StableFit.Application.UserProfiles.Common;
using StableFit.Application.UserProfiles.DTOs;
using StableFit.Domain.Enums;

namespace StableFit.Application.UserProfiles.Commands.CreateUserProfile;

/// <summary>
/// Creates the profile in one step: the account fields plus the optional fitness details
/// collected during onboarding. Omitted details stay unset (goal defaults to WeightLoss).
/// </summary>
/// <remarks>UserId is the authenticated Identity user's ID, set by the controller.</remarks>
public sealed record CreateUserProfileCommand(
    string UserId,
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
    int? DailyCalorieTarget = null) : IRequest<UserProfileDto>, IUserProfileDetails;
