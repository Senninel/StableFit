using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StableFit.Application.UserProfiles.Commands.ClearPreferredGym;
using StableFit.Application.UserProfiles.Commands.CreateUserProfile;
using StableFit.Application.UserProfiles.Commands.SetPreferredGym;
using StableFit.Application.UserProfiles.Commands.UpdateMyUserProfile;
using StableFit.Application.UserProfiles.DTOs;
using StableFit.Application.UserProfiles.Queries.GetAllUserProfiles;
using StableFit.Application.UserProfiles.Queries.GetMyUserProfile;
using StableFit.Application.UserProfiles.Queries.GetUserProfileById;

namespace StableFit.API.Controllers;

[ApiController]
// Untyped error responses (the JWT challenge 401) have an empty body; [ApiController] would
// otherwise document them as ProblemDetails. Typed ones keep their declared type.
[ProducesErrorResponseType(typeof(void))]
[Route("api/user-profiles")]
public sealed class UserProfilesController : ControllerBase
{
    private readonly ISender _sender;
    private readonly StableFit.Application.Interfaces.ICurrentUserService _currentUser;

    public UserProfilesController(ISender sender, StableFit.Application.Interfaces.ICurrentUserService currentUser)
    {
        _sender = sender;
        _currentUser = currentUser;
    }

    /// <summary>Creates the authenticated user's profile, with the optional onboarding details, in one call.</summary>
    [Authorize]
    [HttpPost]
    [ProducesResponseType<UserProfileDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserProfileDto>> CreateUserProfile([FromBody] CreateUserProfileRequest request, CancellationToken ct)
    {
        var userId = _currentUser.UserId 
            ?? throw new StableFit.Application.Exceptions.UnauthorizedException();

        var command = new CreateUserProfileCommand(
            userId, request.Username, request.Name, request.Email,
            request.Bio, request.Goal, request.ScheduleDays, request.AgeYears, request.WeightKg,
            request.HeightCm, request.BiologicalSex, request.DailyCalorieTarget);
        var dto = await _sender.Send(command, ct);
        return Created($"/api/user-profiles/{dto.Id}", dto);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType<UserProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserProfileDto>> GetUserProfileById(Guid id, CancellationToken ct)
    {
        var dto = await _sender.Send(new GetUserProfileByIdQuery(id), ct);
        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpGet]
    [ProducesResponseType<IReadOnlyList<UserProfileDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserProfileDto>>> GetAllUserProfiles(CancellationToken ct)
    {
        var dtos = await _sender.Send(new GetAllUserProfilesQuery(), ct);
        return Ok(dtos);
    }

    /// <summary>Returns the authenticated user's own profile.</summary>
    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType<UserProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserProfileDto>> GetMyProfile(CancellationToken ct)
    {
        var dto = await _sender.Send(new GetMyUserProfileQuery(), ct);
        return Ok(dto);
    }

    /// <summary>Updates the authenticated user's own profile. Returns 204 on success.</summary>
    [Authorize]
    [HttpPut("me")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateMyProfile([FromBody] UpdateMyUserProfileRequest request, CancellationToken ct)
    {
        var command = new UpdateMyUserProfileCommand(
            request.Bio, request.Goal, request.ScheduleDays, request.AgeYears, request.WeightKg,
            request.HeightCm, request.BiologicalSex, request.DailyCalorieTarget);

        await _sender.Send(command, ct);
        return NoContent();
    }

    /// <summary>Sets the authenticated user's preferred gym. Returns 204 on success.</summary>
    [Authorize]
    [HttpPut("me/preferred-gym")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetPreferredGym([FromBody] SetPreferredGymCommand command, CancellationToken ct)
    {
        await _sender.Send(command, ct);
        return NoContent();
    }

    /// <summary>Clears the authenticated user's preferred gym. Returns 204 on success.</summary>
    [Authorize]
    [HttpDelete("me/preferred-gym")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ClearPreferredGym(CancellationToken ct)
    {
        await _sender.Send(new ClearPreferredGymCommand(), ct);
        return NoContent();
    }
}
