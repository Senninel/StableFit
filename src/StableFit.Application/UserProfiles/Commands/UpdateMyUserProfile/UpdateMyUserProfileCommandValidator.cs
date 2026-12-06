using FluentValidation;
using StableFit.Application.UserProfiles.Common;

namespace StableFit.Application.UserProfiles.Commands.UpdateMyUserProfile;

public sealed class UpdateMyUserProfileCommandValidator : AbstractValidator<UpdateMyUserProfileCommand>
{
    public UpdateMyUserProfileCommandValidator()
    {
        Include(new UserProfileDetailsValidator());
    }
}
