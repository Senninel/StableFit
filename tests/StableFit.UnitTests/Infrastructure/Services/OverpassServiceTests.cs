using System.Globalization;
using System.Net;
using System.Text;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using StableFit.Application.Exceptions;
using StableFit.Infrastructure.Services;
using StableFit.Infrastructure.Settings;

namespace StableFit.UnitTests.Infrastructure.Services;

public class OverpassServiceTests
{
    private const string Primary = "https://primary.test/api/interpreter";
    private const string Mirror = "https://mirror.test/api/interpreter";

    private const string ValidJson = """
        {
          "version": 0.6,
          "elements": [
            { "type": "node", "lat": 44.43, "lon": 26.10,
              "tags": { "name": "Sala Atletic", "addr:street": "Strada Lunga", "addr:housenumber": "10", "addr:city": "Bucuresti" } },
            { "type": "way", "center": { "lat": 44.44, "lon": 26.11 },
              "tags": { "name": "Fitness Civic", "opening_hours": "Mo-Su 07:00-22:00" } },
            { "type": "node", "lat": 44.45, "lon": 26.12, "tags": { "leisure": "fitness_centre" } }
          ]
        }
        """;

    private const string HtmlErrorPage = """
        <?xml version="1.0" encoding="UTF-8"?>
        <!DOCTYPE html><html><body><p>The server is probably too busy to handle your request.</p></body></html>
        """;

    private const string RuntimeErrorJson = """
        { "version": 0.6, "elements": [], "remark": "runtime error: Query timed out in \"query\" at line 3 after 26 seconds." }
        """;

    private static HttpResponseMessage Ok(string body, string mediaType = "application/json") =>
        new(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, mediaType) };

    private static HttpResponseMessage Status(HttpStatusCode status) =>
        new(status) { Content = new StringContent("busy") };

    /// <summary>Answers each endpoint with its own function and records the order of calls.</summary>
    private sealed class FakeHandler : HttpMessageHandler
    {
        private readonly Dictionary<string, Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>>> _routes;

        public FakeHandler(Dictionary<string, Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>>> routes)
        {
            _routes = routes;
        }

        public List<string> Calls { get; } = [];
        public List<string> Bodies { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var url = request.RequestUri!.ToString();
            Calls.Add(url);
            Bodies.Add(await request.Content!.ReadAsStringAsync(cancellationToken));
            return await _routes[url](request, cancellationToken);
        }
    }

    private static Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> Answer(
        Func<HttpResponseMessage> response) => (_, _) => Task.FromResult(response());

    /// <summary>Never answers: only the cancellation token ends it (a server that hangs).</summary>
    private static Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> Hang() =>
        async (_, ct) =>
        {
            await Task.Delay(Timeout.Infinite, ct);
            throw new InvalidOperationException("unreachable");
        };

    private static (OverpassService Service, FakeHandler Handler) Create(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> primary,
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> mirror,
        TimeSpan? perServer = null,
        TimeSpan? total = null)
    {
        var handler = new FakeHandler(new() { [Primary] = primary, [Mirror] = mirror });
        var settings = Options.Create(new OverpassSettings
        {
            Endpoints = [Primary, Mirror],
            PerServerTimeout = perServer ?? TimeSpan.FromSeconds(5),
            TotalTimeout = total ?? TimeSpan.FromSeconds(10)
        });
        var service = new OverpassService(new HttpClient(handler), settings, NullLogger<OverpassService>.Instance);
        return (service, handler);
    }

    [Fact]
    public async Task GetNearbyGymsAsync_PrimaryAnswers_MapsNamedGymsAndSkipsMirror()
    {
        var (service, handler) = Create(Answer(() => Ok(ValidJson)), Answer(() => Ok(ValidJson)));

        var gyms = await service.GetNearbyGymsAsync(44.4268, 26.1025, 2000);

        gyms.Select(g => g.Name).Should().Equal("Sala Atletic", "Fitness Civic");
        gyms[0].Address.Should().Be("Strada Lunga 10, Bucuresti");
        gyms[1].Latitude.Should().Be(44.44); // a "way" uses its centre
        gyms[1].OpeningHours.Should().Be("Mo-Su 07:00-22:00");
        handler.Calls.Should().Equal(Primary);
    }

    [Theory]
    [InlineData(HttpStatusCode.BadGateway)]
    [InlineData(HttpStatusCode.GatewayTimeout)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    public async Task GetNearbyGymsAsync_PrimaryReturnsErrorStatus_TriesMirror(HttpStatusCode status)
    {
        var (service, handler) = Create(Answer(() => Status(status)), Answer(() => Ok(ValidJson)));

        var gyms = await service.GetNearbyGymsAsync(44.4268, 26.1025, 2000);

        gyms.Should().HaveCount(2);
        handler.Calls.Should().Equal(Primary, Mirror);
    }

    [Fact]
    public async Task GetNearbyGymsAsync_Primary200WithHtmlPage_CountsAsFailureAndTriesMirror()
    {
        var (service, handler) = Create(Answer(() => Ok(HtmlErrorPage, "text/html")), Answer(() => Ok(ValidJson)));

        var gyms = await service.GetNearbyGymsAsync(44.4268, 26.1025, 2000);

        gyms.Should().HaveCount(2);
        handler.Calls.Should().Equal(Primary, Mirror);
    }

    [Theory]
    [InlineData(RuntimeErrorJson)]
    [InlineData("""{ "version": 0.6 }""")]
    public async Task GetNearbyGymsAsync_Primary200WithoutUsableData_CountsAsFailureAndTriesMirror(string body)
    {
        var (service, handler) = Create(Answer(() => Ok(body)), Answer(() => Ok(ValidJson)));

        var gyms = await service.GetNearbyGymsAsync(44.4268, 26.1025, 2000);

        gyms.Should().HaveCount(2);
        handler.Calls.Should().Equal(Primary, Mirror);
    }

    [Fact]
    public async Task GetNearbyGymsAsync_PrimaryUnreachable_TriesMirror()
    {
        var (service, handler) = Create(
            (_, _) => throw new HttpRequestException("connection refused"),
            Answer(() => Ok(ValidJson)));

        var gyms = await service.GetNearbyGymsAsync(44.4268, 26.1025, 2000);

        gyms.Should().HaveCount(2);
        handler.Calls.Should().Equal(Primary, Mirror);
    }

    [Fact]
    public async Task GetNearbyGymsAsync_PrimaryExceedsPerServerTimeout_TriesMirror()
    {
        var (service, handler) = Create(Hang(), Answer(() => Ok(ValidJson)), perServer: TimeSpan.FromMilliseconds(100));

        var gyms = await service.GetNearbyGymsAsync(44.4268, 26.1025, 2000);

        gyms.Should().HaveCount(2);
        handler.Calls.Should().Equal(Primary, Mirror);
    }

    [Fact]
    public async Task GetNearbyGymsAsync_EveryServerFails_ThrowsServiceUnavailable503()
    {
        var (service, handler) = Create(
            Answer(() => Status(HttpStatusCode.BadGateway)),
            Answer(() => Ok(HtmlErrorPage, "text/html")));

        var act = () => service.GetNearbyGymsAsync(44.4268, 26.1025, 2000);

        (await act.Should().ThrowAsync<ServiceUnavailableException>()).Which.StatusCode.Should().Be(503);
        handler.Calls.Should().Equal(Primary, Mirror);
    }

    [Fact]
    public async Task GetNearbyGymsAsync_TotalBudgetSpent_ThrowsServiceUnavailableWithoutWaitingForEachServer()
    {
        var (service, _) = Create(Hang(), Hang(),
            perServer: TimeSpan.FromSeconds(30), total: TimeSpan.FromMilliseconds(200));
        var started = DateTime.UtcNow;

        var act = () => service.GetNearbyGymsAsync(44.4268, 26.1025, 2000);

        await act.Should().ThrowAsync<ServiceUnavailableException>();
        (DateTime.UtcNow - started).Should().BeLessThan(TimeSpan.FromSeconds(5));
    }

    [Fact]
    public async Task GetNearbyGymsAsync_CallerCancels_ThrowsCancellationNot503()
    {
        var (service, handler) = Create(Hang(), Answer(() => Ok(ValidJson)));
        using var cts = new CancellationTokenSource(TimeSpan.FromMilliseconds(100));

        var act = () => service.GetNearbyGymsAsync(44.4268, 26.1025, 2000, cts.Token);

        await act.Should().ThrowAsync<OperationCanceledException>();
        handler.Calls.Should().Equal(Primary);
    }

    [Fact]
    public async Task GetNearbyGymsAsync_RomanianCulture_SendsCoordinatesWithDecimalPoint()
    {
        var (service, handler) = Create(Answer(() => Ok(ValidJson)), Answer(() => Ok(ValidJson)));
        var previous = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = new CultureInfo("ro-RO");
        try
        {
            await service.GetNearbyGymsAsync(44.4268, 26.1025, 2000);
        }
        finally
        {
            CultureInfo.CurrentCulture = previous;
        }

        var query = Uri.UnescapeDataString(handler.Bodies.Single()["data=".Length..]);
        query.Should().Contain("around:2000,44.4268,26.1025").And.Contain("[timeout:25]");
    }
}
