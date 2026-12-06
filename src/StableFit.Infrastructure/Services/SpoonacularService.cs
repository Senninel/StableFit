using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using StableFit.Application.Exceptions;
using StableFit.Application.Interfaces;
using StableFit.Application.Nutrition.DTOs;

namespace StableFit.Infrastructure.Services;

/// <summary>
/// Spoonacular food API. A failed call is never turned into "no results": 402 (the free key's
/// daily quota is used up) throws <see cref="QuotaExceededException"/>, any other failure
/// (5xx, 401 bad key, 429, network, timeout) throws <see cref="ServiceUnavailableException"/>.
/// Both become 503 ProblemDetails, told apart by their title. Only a 404 for an unknown
/// ingredient id returns null (the controller answers 404).
/// </summary>
public sealed class SpoonacularService : INutritionApiService
{
    private readonly HttpClient _httpClient;

    public SpoonacularService(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public async Task<IReadOnlyList<FoodSearchResultDto>> SearchFoodsAsync(string query, CancellationToken cancellationToken = default)
    {
        var url = $"/food/ingredients/search?query={Uri.EscapeDataString(query)}&number=10";
        using var httpResponse = await SendAsync(url, cancellationToken);
        EnsureSuccess(httpResponse);

        var response = await httpResponse.Content.ReadFromJsonAsync<SpoonacularSearchResponse>(cancellationToken);

        if (response?.Results is null)
            return [];

        return response.Results
            .Select(r => new FoodSearchResultDto(
                r.Id,
                r.Name,
                r.Image is not null ? $"https://spoonacular.com/cdn/ingredients_100x100/{r.Image}" : null))
            .ToList()
            .AsReadOnly();
    }

    public async Task<FoodNutritionDto?> GetFoodNutritionAsync(int spoonacularId, double amountGrams, CancellationToken cancellationToken = default)
    {
        var amount = amountGrams.ToString(System.Globalization.CultureInfo.InvariantCulture);
        var url = $"/food/ingredients/{spoonacularId}/information?amount={amount}&unit=grams";
        using var httpResponse = await SendAsync(url, cancellationToken);

        if (httpResponse.StatusCode == HttpStatusCode.NotFound)
            return null;

        EnsureSuccess(httpResponse);

        var response = await httpResponse.Content.ReadFromJsonAsync<SpoonacularIngredientResponse>(cancellationToken);

        if (response is null)
            return null;

        var nutrients = response.Nutrition?.Nutrients ?? [];

        return new FoodNutritionDto(
            response.Name,
            GetNutrientAmount(nutrients, "Calories"),
            GetNutrientAmount(nutrients, "Protein"),
            GetNutrientAmount(nutrients, "Carbohydrates"),
            GetNutrientAmount(nutrients, "Fat"));
    }

    private async Task<HttpResponseMessage> SendAsync(string url, CancellationToken cancellationToken)
    {
        try
        {
            return await _httpClient.GetAsync(url, cancellationToken);
        }
        catch (HttpRequestException)
        {
            throw new ServiceUnavailableException("The food database (Spoonacular) could not be reached.");
        }
        catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            // HttpClient's own timeout, not the caller giving up.
            throw new ServiceUnavailableException("The food database (Spoonacular) did not answer in time.");
        }
    }

    private static void EnsureSuccess(HttpResponseMessage response)
    {
        if (response.IsSuccessStatusCode)
            return;

        if (response.StatusCode == HttpStatusCode.PaymentRequired)
            throw new QuotaExceededException("The daily quota of the food database (Spoonacular) is used up.");

        throw new ServiceUnavailableException(
            $"The food database (Spoonacular) answered {(int)response.StatusCode}.");
    }

    private static double GetNutrientAmount(IEnumerable<SpoonacularNutrient> nutrients, string name)
        => nutrients.FirstOrDefault(n => n.Name.Equals(name, StringComparison.OrdinalIgnoreCase))?.Amount ?? 0;

    private sealed record SpoonacularSearchResponse(
        [property: JsonPropertyName("results")] List<SpoonacularSearchResult> Results);

    private sealed record SpoonacularSearchResult(
        [property: JsonPropertyName("id")] int Id,
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("image")] string? Image);

    private sealed record SpoonacularIngredientResponse(
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("nutrition")] SpoonacularNutrition? Nutrition);

    private sealed record SpoonacularNutrition(
        [property: JsonPropertyName("nutrients")] List<SpoonacularNutrient> Nutrients);

    private sealed record SpoonacularNutrient(
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("amount")] double Amount,
        [property: JsonPropertyName("unit")] string Unit);
}
