using FluentValidation;

namespace StableFit.Application.Nutrition.Queries.SearchFood;

/// <summary>
/// Rules for GET /api/nutrition/search. Runs in ValidationBehavior before the handler, so an
/// empty or blank query becomes a 400 ValidationProblemDetails (field → messages) instead of a
/// plain string, and never reaches Spoonacular (whose free key has a small daily quota).
/// </summary>
public sealed class SearchFoodQueryValidator : AbstractValidator<SearchFoodQuery>
{
    public const int MaxQueryLength = 100;

    public SearchFoodQueryValidator()
    {
        RuleFor(x => x.Query)
            .Must(q => !string.IsNullOrWhiteSpace(q)).WithMessage("Query is required.")
            .MaximumLength(MaxQueryLength).WithMessage($"Query must be at most {MaxQueryLength} characters.");
    }
}
