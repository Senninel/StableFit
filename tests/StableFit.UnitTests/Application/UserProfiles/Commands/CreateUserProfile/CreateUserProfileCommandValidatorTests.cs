using FluentValidation.TestHelper;
using StableFit.Application.UserProfiles.Commands.CreateUserProfile;
using StableFit.Domain.Enums;

namespace StableFit.UnitTests.Application.UserProfiles.Commands.CreateUserProfile;

public class CreateUserProfileCommandValidatorTests
{
    private readonly CreateUserProfileCommandValidator _validator;

    public CreateUserProfileCommandValidatorTests()
    {
        _validator = new CreateUserProfileCommandValidator();
    }

    [Fact]
    public void Validate_ValidCommand_ShouldNotHaveAnyErrors()
    {
        var command = new CreateUserProfileCommand("user-123", "testuser", "Test User", "test@example.com");
        var result = _validator.TestValidate(command);
        result.ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData("")]
    [InlineData(null)]
    public void Validate_EmptyUsername_ShouldHaveValidationError(string? emptyUsername)
    {
        var command = new CreateUserProfileCommand("user-123", emptyUsername!, "Test User", "test@example.com");
        var result = _validator.TestValidate(command);
        result.ShouldHaveValidationErrorFor(x => x.Username);
    }

    [Fact]
    public void Validate_UsernameTooLong_ShouldHaveValidationError()
    {
        var longUsername = new string('a', 51);
        var command = new CreateUserProfileCommand("user-123", longUsername, "Test User", "test@example.com");
        var result = _validator.TestValidate(command);
        result.ShouldHaveValidationErrorFor(x => x.Username);
    }

    [Theory]
    [InlineData("")]
    [InlineData(null)]
    public void Validate_EmptyName_ShouldHaveValidationError(string? emptyName)
    {
        var command = new CreateUserProfileCommand("user-123", "testuser", emptyName!, "test@example.com");
        var result = _validator.TestValidate(command);
        result.ShouldHaveValidationErrorFor(x => x.Name);
    }

    [Fact]
    public void Validate_NameTooLong_ShouldHaveValidationError()
    {
        var longName = new string('a', 201);
        var command = new CreateUserProfileCommand("user-123", "testuser", longName, "test@example.com");
        var result = _validator.TestValidate(command);
        result.ShouldHaveValidationErrorFor(x => x.Name);
    }

    [Theory]
    [InlineData("")]
    [InlineData(null)]
    [InlineData("not-an-email")]
    public void Validate_InvalidEmail_ShouldHaveValidationError(string? invalidEmail)
    {
        var command = new CreateUserProfileCommand("user-123", "testuser", "Test User", invalidEmail!);
        var result = _validator.TestValidate(command);
        result.ShouldHaveValidationErrorFor(x => x.Email);
    }

    [Fact]
    public void Validate_EmailTooLong_ShouldHaveValidationError()
    {
        var longEmail = new string('a', 311) + "@example.com"; // 321 chars
        var command = new CreateUserProfileCommand("user-123", "testuser", "Test User", longEmail);
        var result = _validator.TestValidate(command);
        result.ShouldHaveValidationErrorFor(x => x.Email);
    }

    // Optional details: same rules as PUT /me (UpdateMyUserProfileCommandValidator).

    private static CreateUserProfileCommand WithDetails(
        string? bio = null, int? age = null, double? weight = null, int? height = null, int? kcal = null) =>
        new("user-123", "testuser", "Test User", "test@example.com",
            Bio: bio, AgeYears: age, WeightKg: weight, HeightCm: height, DailyCalorieTarget: kcal);

    [Fact]
    public void Validate_FullOnboardingDetails_ShouldNotHaveAnyErrors()
    {
        var command = new CreateUserProfileCommand("user-123", "testuser", "Test User", "test@example.com",
            "Bio", FitnessGoal.MuscleGain, [DayOfWeek.Monday], 25, 75.5, 180, BiologicalSex.Female, 2200);
        var result = _validator.TestValidate(command);
        result.ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(10)]
    [InlineData(120)]
    public void Validate_AgeAtBounds_ShouldNotHaveValidationError(int age)
    {
        var result = _validator.TestValidate(WithDetails(age: age));
        result.ShouldNotHaveValidationErrorFor(x => x.AgeYears);
    }

    [Theory]
    [InlineData(9)]
    [InlineData(121)]
    public void Validate_AgeOutOfRange_ShouldHaveValidationError(int age)
    {
        var result = _validator.TestValidate(WithDetails(age: age));
        result.ShouldHaveValidationErrorFor(x => x.AgeYears);
    }

    [Theory]
    [InlineData(19.9)]
    [InlineData(500.1)]
    public void Validate_WeightOutOfRange_ShouldHaveValidationError(double weight)
    {
        var result = _validator.TestValidate(WithDetails(weight: weight));
        result.ShouldHaveValidationErrorFor(x => x.WeightKg);
    }

    [Theory]
    [InlineData(49)]
    [InlineData(301)]
    public void Validate_HeightOutOfRange_ShouldHaveValidationError(int height)
    {
        var result = _validator.TestValidate(WithDetails(height: height));
        result.ShouldHaveValidationErrorFor(x => x.HeightCm);
    }

    [Theory]
    [InlineData(499)]
    [InlineData(10001)]
    public void Validate_CalorieTargetOutOfRange_ShouldHaveValidationError(int kcal)
    {
        var result = _validator.TestValidate(WithDetails(kcal: kcal));
        result.ShouldHaveValidationErrorFor(x => x.DailyCalorieTarget);
    }

    [Fact]
    public void Validate_BioTooLong_ShouldHaveValidationError()
    {
        var result = _validator.TestValidate(WithDetails(bio: new string('a', 501)));
        result.ShouldHaveValidationErrorFor(x => x.Bio);
    }

    [Fact]
    public void Validate_UndefinedGoal_ShouldHaveValidationError()
    {
        var command = new CreateUserProfileCommand("user-123", "testuser", "Test User", "test@example.com",
            Goal: (FitnessGoal)99);
        var result = _validator.TestValidate(command);
        result.ShouldHaveValidationErrorFor(x => x.Goal);
    }

    [Fact]
    public void Validate_UndefinedBiologicalSex_ShouldHaveValidationError()
    {
        var command = new CreateUserProfileCommand("user-123", "testuser", "Test User", "test@example.com",
            BiologicalSex: (BiologicalSex)99);
        var result = _validator.TestValidate(command);
        result.ShouldHaveValidationErrorFor(x => x.BiologicalSex);
    }

    [Fact]
    public void Validate_UndefinedScheduleDay_ShouldHaveValidationError()
    {
        var command = new CreateUserProfileCommand("user-123", "testuser", "Test User", "test@example.com",
            ScheduleDays: [DayOfWeek.Monday, (DayOfWeek)99]);
        var result = _validator.TestValidate(command);
        result.ShouldHaveValidationErrorFor("ScheduleDays[1]");
    }
}
