using System.Net;
using System.Text;
using FluentAssertions;
using StableFit.Application.Exceptions;
using StableFit.Infrastructure.Services;

namespace StableFit.UnitTests.Infrastructure.Services;

public class SpoonacularServiceTests
{
    private const string SearchJson = """
        { "results": [
            { "id": 9003, "name": "apple", "image": "apple.jpg" },
            { "id": 1123, "name": "egg", "image": null }
        ] }
        """;

    private const string IngredientJson = """
        { "name": "apple", "nutrition": { "nutrients": [
            { "name": "Calories", "amount": 104, "unit": "kcal" },
            { "name": "Protein", "amount": 0.5, "unit": "g" },
            { "name": "Carbohydrates", "amount": 27.6, "unit": "g" },
            { "name": "Fat", "amount": 0.3, "unit": "g" }
        ] } }
        """;

    /// <summary>Answers every request with one function and records the URLs asked for.</summary>
    private sealed class FakeHandler(Func<HttpRequestMessage, HttpResponseMessage> answer) : HttpMessageHandler
    {
        public List<string> Calls { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Calls.Add(request.RequestUri!.PathAndQuery);
            return Task.FromResult(answer(request));
        }
    }

    /// <summary>Never answers; only a cancellation (HttpClient timeout or caller) ends the request.</summary>
    private sealed class HangingHandler : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            await Task.Delay(Timeout.Infinite, cancellationToken);
            throw new InvalidOperationException("unreachable");
        }
    }

    private static (SpoonacularService Service, FakeHandler Handler) Create(Func<HttpRequestMessage, HttpResponseMessage> answer)
    {
        var handler = new FakeHandler(answer);
        var client = new HttpClient(handler) { BaseAddress = new Uri("https://spoonacular.test") };
        return (new SpoonacularService(client), handler);
    }

    private static HttpResponseMessage Json(string body) =>
        new(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };

    private static HttpResponseMessage Status(HttpStatusCode status) =>
        new(status) { Content = new StringContent("{}", Encoding.UTF8, "application/json") };

    [Fact]
    public async Task SearchFoodsAsync_Success_MapsResultsWithImageUrls()
    {
        var (service, handler) = Create(_ => Json(SearchJson));

        var results = await service.SearchFoodsAsync("apple pie");

        handler.Calls.Should().ContainSingle().Which.Should().Be("/food/ingredients/search?query=apple%20pie&number=10");
        results.Should().HaveCount(2);
        results[0].SpoonacularId.Should().Be(9003);
        results[0].ImageUrl.Should().Be("https://spoonacular.com/cdn/ingredients_100x100/apple.jpg");
        results[1].ImageUrl.Should().BeNull();
    }

    [Fact]
    public async Task SearchFoodsAsync_PaymentRequired_ThrowsQuotaExceededException()
    {
        var (service, _) = Create(_ => Status(HttpStatusCode.PaymentRequired));

        var act = () => service.SearchFoodsAsync("apple");

        var error = await act.Should().ThrowAsync<QuotaExceededException>();
        error.Which.StatusCode.Should().Be(503);
        error.Which.ErrorCode.Should().Be("QUOTA_EXCEEDED");
    }

    [Theory]
    [InlineData(HttpStatusCode.InternalServerError)]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    public async Task SearchFoodsAsync_OtherFailure_ThrowsServiceUnavailableException(HttpStatusCode status)
    {
        var (service, _) = Create(_ => Status(status));

        var act = () => service.SearchFoodsAsync("apple");

        await act.Should().ThrowAsync<ServiceUnavailableException>();
    }

    [Fact]
    public async Task SearchFoodsAsync_NetworkError_ThrowsServiceUnavailableException()
    {
        var (service, _) = Create(_ => throw new HttpRequestException("connection refused"));

        var act = () => service.SearchFoodsAsync("apple");

        await act.Should().ThrowAsync<ServiceUnavailableException>();
    }

    [Fact]
    public async Task GetFoodNutritionAsync_Success_ReadsNutrientsWithInvariantAmount()
    {
        var (service, handler) = Create(_ => Json(IngredientJson));

        var food = await service.GetFoodNutritionAsync(9003, 182.5);

        handler.Calls.Should().ContainSingle()
            .Which.Should().Be("/food/ingredients/9003/information?amount=182.5&unit=grams");
        food.Should().NotBeNull();
        food!.Name.Should().Be("apple");
        food.Calories.Should().Be(104);
        food.ProteinGrams.Should().Be(0.5);
        food.CarbGrams.Should().Be(27.6);
        food.FatGrams.Should().Be(0.3);
    }

    [Fact]
    public async Task GetFoodNutritionAsync_NotFound_ReturnsNull()
    {
        var (service, _) = Create(_ => Status(HttpStatusCode.NotFound));

        var food = await service.GetFoodNutritionAsync(1, 100);

        food.Should().BeNull();
    }

    [Fact]
    public async Task GetFoodNutritionAsync_ServerError_ThrowsServiceUnavailableException()
    {
        var (service, _) = Create(_ => Status(HttpStatusCode.InternalServerError));

        var act = () => service.GetFoodNutritionAsync(9003, 100);

        await act.Should().ThrowAsync<ServiceUnavailableException>();
    }

    [Fact]
    public async Task GetFoodNutritionAsync_HttpClientTimeout_ThrowsServiceUnavailableException()
    {
        // A server that never answers: only HttpClient's own timeout ends the request.
        var client = new HttpClient(new HangingHandler())
        {
            BaseAddress = new Uri("https://spoonacular.test"),
            Timeout = TimeSpan.FromMilliseconds(50)
        };
        var service = new SpoonacularService(client);

        var act = () => service.GetFoodNutritionAsync(9003, 100);

        await act.Should().ThrowAsync<ServiceUnavailableException>()
            .WithMessage("*did not answer in time*");
    }

    [Fact]
    public async Task GetFoodNutritionAsync_CallerCancels_LetsCancellationThrough()
    {
        var client = new HttpClient(new HangingHandler()) { BaseAddress = new Uri("https://spoonacular.test") };
        var service = new SpoonacularService(client);
        using var cts = new CancellationTokenSource(TimeSpan.FromMilliseconds(50));

        var act = () => service.GetFoodNutritionAsync(9003, 100, cts.Token);

        // The browser gave up: that is not an outage, so no 503.
        await act.Should().ThrowAsync<OperationCanceledException>();
    }

    [Fact]
    public async Task GetFoodNutritionAsync_PaymentRequired_ThrowsQuotaExceededException()
    {
        var (service, _) = Create(_ => Status(HttpStatusCode.PaymentRequired));

        var act = () => service.GetFoodNutritionAsync(9003, 100);

        await act.Should().ThrowAsync<QuotaExceededException>();
    }
}
