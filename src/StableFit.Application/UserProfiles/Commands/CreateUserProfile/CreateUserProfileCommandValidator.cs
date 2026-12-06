using FluentValidation;
using StableFit.Application.UserProfiles.Common;

namespace StableFit.Application.UserProfiles.Commands.CreateUserProfile;

public sealed class CreateUserProfileCommandValidator : AbstractValidator<CreateUserProfileCommand>
{
    public CreateUserProfileCommandValidator()
    {
        RuleFor(x => x.Username)
            .NotEmpty()
            .MaximumLength(50);

        RuleFor(x => x.Name)
            .NotEmpty()
            .MaximumLength(200);

        RuleFor(x => x.Email)
            .NotEmpty()
            .EmailAddress()
            .MaximumLength(320);

        // Same rules as PUT /me for the optional details.
        Include(new UserProfileDetailsValidator());
    }
}
