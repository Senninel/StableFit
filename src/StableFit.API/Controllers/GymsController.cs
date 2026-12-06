using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StableFit.Application.Gyms.DTOs;
using StableFit.Application.Gyms.Queries.GetNearbyGyms;

namespace StableFit.API.Controllers;

[ApiController]
// Untyped error responses (the JWT challenge 401) have an empty body; [ApiController] would
// otherwise document them as ProblemDetails. Typed ones keep their declared type.
[ProducesErrorResponseType(typeof(void))]
[Route("api/gyms")]
[Authorize]
[ProducesResponseType(StatusCodes.Status401Unauthorized)] // JWT challenge: empty body
public sealed class GymsController : ControllerBase
{
    private readonly ISender _sender;

    public GymsController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>
    /// Gyms within <paramref name="radius"/> metres. Coordinates and radius are checked by
    /// GetNearbyGymsQueryValidator (400 ValidationProblemDetails). Answers are cached for 24 h;
    /// an uncached search can take up to about a minute when OpenStreetMap is busy, and if
    /// every Overpass server fails the answer is 503 ProblemDetails.
    /// </summary>
    [HttpGet("nearby")]
    [ProducesResponseType<IReadOnlyList<GymDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<IReadOnlyList<GymDto>>> GetNearby(
        [FromQuery] double lat,
        [FromQuery] double lng,
        [FromQuery] int radius = 2000,
        CancellationToken ct = default)
    {
        var query = new GetNearbyGymsQuery
        {
            Latitude = lat,
            Longitude = lng,
            RadiusMeters = radius
        };

        var result = await _sender.Send(query, ct);
        return Ok(result);
    }
}
