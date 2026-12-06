using MediatR;
using StableFit.Application.Interfaces;
using StableFit.Application.UserProfiles.DTOs;
using StableFit.Domain.Entities;

namespace StableFit.Application.UserProfiles.Commands.CreateUserProfile;

public sealed class CreateUserProfileCommandHandler : IRequestHandler<CreateUserProfileCommand, UserProfileDto>
{
    private readonly IUserProfileRepository _repository;
    private readonly IApplicationDbContext _dbContext;

    public CreateUserProfileCommandHandler(IUserProfileRepository repository, IApplicationDbContext dbContext)
    {
        _repository = repository;
        _dbContext = dbContext;
    }

    public async Task<UserProfileDto> Handle(CreateUserProfileCommand request, CancellationToken cancellationToken)
    {
        var existingByUsername = await _repository.GetByUsernameAsync(request.Username, cancellationToken);
        if (existingByUsername is not null)
            throw new InvalidOperationException("Username is already in use.");

        var existingByEmail = await _repository.GetByEmailAsync(request.Email, cancellationToken);
        if (existingByEmail is not null)
            throw new InvalidOperationException("Email is already in use.");

        var profile = UserProfile.Create(request.UserId, request.Username, request.Name, request.Email);

        // Details from onboarding go in before the single SaveChanges, so the profile is
        // created complete or not at all.
        profile.Update(request.Bio, request.Goal, request.ScheduleDays, request.AgeYears, request.WeightKg,
            request.HeightCm, request.BiologicalSex, request.DailyCalorieTarget);

        await _repository.AddAsync(profile, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return MapToDto(profile);
    }

    private static UserProfileDto MapToDto(UserProfile profile) =>
        new(profile.Id, profile.UserId, profile.Username, profile.Name, profile.Email,
            profile.Bio, profile.Goal, profile.ScheduleDays, profile.AgeYears, profile.WeightKg,
            profile.HeightCm, profile.BiologicalSex, profile.DailyCalorieTarget,
            profile.PreferredGymName, profile.PreferredGymAddress,
            profile.PreferredGymLatitude, profile.PreferredGymLongitude);
}
