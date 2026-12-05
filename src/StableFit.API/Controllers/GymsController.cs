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

    [HttpGet("nearby")]
    [ProducesResponseType<IReadOnlyList<GymDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<string>(StatusCodes.Status400BadRequest)] // plain message, not ProblemDetails
    public async Task<ActionResult<IReadOnlyList<GymDto>>> GetNearby(
        [FromQuery] double lat,
        [FromQuery] double lng,
        [FromQuery] int radius = 2000,
        CancellationToken ct = default)
    {
        if (lat is < -90 or > 90 || lng is < -180 or > 180)
            return BadRequest("Invalid coordinates.");

        if (radius is < 100 or > 10000)
            return BadRequest("Radius must be between 100 and 10000 metres.");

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
