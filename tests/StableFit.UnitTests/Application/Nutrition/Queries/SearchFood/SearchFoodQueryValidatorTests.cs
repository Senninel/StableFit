using FluentValidation.TestHelper;
using StableFit.Application.Nutrition.Queries.SearchFood;

namespace StableFit.UnitTests.Application.Nutrition.Queries.SearchFood;

public class SearchFoodQueryValidatorTests
{
    private readonly SearchFoodQueryValidator _validator = new();

    [Theory]
    [InlineData("ou")]
    [InlineData("piept de pui")]
    public void Validate_ValidQuery_ShouldNotHaveAnyErrors(string query)
    {
        var result = _validator.TestValidate(new SearchFoodQuery(query));
        result.ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Validate_BlankQuery_ShouldHaveValidationError(string query)
    {
        var result = _validator.TestValidate(new SearchFoodQuery(query));
        result.ShouldHaveValidationErrorFor(x => x.Query).WithErrorMessage("Query is required.");
    }

    [Fact]
    public void Validate_QueryAtMaxLength_ShouldNotHaveAnyErrors()
    {
        var query = new string('a', SearchFoodQueryValidator.MaxQueryLength);
        var result = _validator.TestValidate(new SearchFoodQuery(query));
        result.ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void Validate_QueryTooLong_ShouldHaveValidationError()
    {
        var query = new string('a', SearchFoodQueryValidator.MaxQueryLength + 1);
        var result = _validator.TestValidate(new SearchFoodQuery(query));
        result.ShouldHaveValidationErrorFor(x => x.Query);
    }
}
