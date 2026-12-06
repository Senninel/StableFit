using System.Text.Json.Serialization;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StableFit.Application.Nutrition.Commands.AddNutritionEntry;
using StableFit.Application.Nutrition.Commands.DeleteNutritionEntry;
using StableFit.Application.Nutrition.DTOs;
using StableFit.Application.Nutrition.Queries.GetDiaryEntries;
using StableFit.Application.Nutrition.Queries.GetFoodNutrition;
using StableFit.Application.Nutrition.Queries.SearchFood;
using StableFit.Domain.Enums;

namespace StableFit.API.Controllers;

[ApiController]
// Untyped error responses (the JWT challenge 401) have an empty body; [ApiController] would
// otherwise document them as ProblemDetails. Typed ones keep their declared type.
[ProducesErrorResponseType(typeof(void))]
[Route("api/nutrition")]
[Authorize]
[ProducesResponseType(StatusCodes.Status401Unauthorized)] // JWT challenge: empty body
public sealed class NutritionController : ControllerBase
{
    private readonly ISender _sender;

    public NutritionController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>
    /// Searches Spoonacular for food ingredients matching the query. A blank query is rejected by
    /// SearchFoodQueryValidator (400 ValidationProblemDetails). 503 ProblemDetails when
    /// Spoonacular fails; its title is QUOTA_EXCEEDED when the daily quota is used up.
    /// </summary>
    [HttpGet("search")]
    [ProducesResponseType<IReadOnlyList<FoodSearchResultDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<IReadOnlyList<FoodSearchResultDto>>> SearchFood([FromQuery] string? query, CancellationToken ct)
    {
        // Nullable on purpose: a missing or empty query reaches the validator, so every bad
        // query gets the same ValidationProblemDetails instead of a model-binding error.
        var results = await _sender.Send(new SearchFoodQuery(query ?? string.Empty), ct);
        return Ok(results);
    }

    /// <summary>
    /// Returns nutrition data for a Spoonacular ingredient at a given gram amount. 503
    /// ProblemDetails when Spoonacular fails (title QUOTA_EXCEEDED when the daily quota is used up).
    /// </summary>
    [HttpGet("food/{spoonacularId:int}")]
    [ProducesResponseType<FoodNutritionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<FoodNutritionDto>> GetFoodNutrition(int spoonacularId, [FromQuery] double grams = 100, CancellationToken ct = default)
    {
        var nutrition = await _sender.Send(new GetFoodNutritionQuery(spoonacularId, grams), ct);
        return nutrition is null ? NotFound() : Ok(nutrition);
    }

    /// <summary>Returns all diary entries for the authenticated user on the given date.</summary>
    [HttpGet("diary")]
    [ProducesResponseType<IReadOnlyList<NutritionEntryDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<NutritionEntryDto>>> GetDiaryEntries([FromQuery] DateOnly? date, CancellationToken ct)
    {
        var targetDate = date ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var entries = await _sender.Send(new GetDiaryEntriesQuery(targetDate), ct);
        return Ok(entries);
    }

    /// <summary>Adds a food entry to the authenticated user's diary.</summary>
    [HttpPost("diary")]
    [ProducesResponseType<NutritionEntryDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<NutritionEntryDto>> AddDiaryEntry([FromBody] AddNutritionEntryRequest request, CancellationToken ct)
    {
        var command = new AddNutritionEntryCommand
        {
            MealType = request.MealType,
            FoodName = request.FoodName,
            Calories = request.Calories,
            ProteinGrams = request.ProteinGrams,
            CarbGrams = request.CarbGrams,
            FatGrams = request.FatGrams,
            ServingDescription = request.ServingDescription,
            Date = request.Date ?? DateOnly.FromDateTime(DateTime.UtcNow)
        };

        var dto = await _sender.Send(command, ct);
        return Created($"/api/nutrition/diary", dto);
    }

    /// <summary>Removes a diary entry. Returns 204 on success.</summary>
    [HttpDelete("diary/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteDiaryEntry(Guid id, CancellationToken ct)
    {
        await _sender.Send(new DeleteNutritionEntryCommand(id), ct);
        return NoContent();
    }
}

// [JsonRequired] on the value types: a missing number is a 400, not a silent 0
// (a double that is left out would otherwise deserialize as 0 kcal). The OpenAPI spec already
// lists these fields as required, so the generated frontend types do not change.
public sealed record AddNutritionEntryRequest(
    [property: JsonRequired] MealType MealType,
    string FoodName,
    [property: JsonRequired] double Calories,
    [property: JsonRequired] double ProteinGrams,
    [property: JsonRequired] double CarbGrams,
    [property: JsonRequired] double FatGrams,
    string? ServingDescription,
    DateOnly? Date);
