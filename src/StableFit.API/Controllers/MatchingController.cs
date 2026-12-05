using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StableFit.Application.Matching.Commands.EnsureMatchingRun;
using StableFit.Application.Matching.Commands.SubmitDecision;
using StableFit.Application.Matching.DTOs;
using StableFit.Application.Matching.Queries.GetMyActiveMatch;
using StableFit.Application.Matching.Queries.GetMyRecommendations;

namespace StableFit.API.Controllers;

[ApiController]
// Untyped error responses (the JWT challenge 401) have an empty body; [ApiController] would
// otherwise document them as ProblemDetails. Typed ones keep their declared type.
[ProducesErrorResponseType(typeof(void))]
[Route("api/matching")]
[Authorize]
[ProducesResponseType(StatusCodes.Status401Unauthorized)] // JWT challenge: empty body
public sealed class MatchingController : ControllerBase
{
    private readonly ISender _sender;

    public MatchingController(ISender sender)
    {
        _sender = sender;
    }

    /// <summary>
    /// Ensures the current 24h matching run exists and materializes top-K recommendations for all eligible users.
    /// Returns the run Id.
    ///
    /// Note: For MVP this endpoint is protected but not role-restricted.
    /// In later phases you may want to require an admin role or run it via a background job.
    /// </summary>
    [HttpPost("run/ensure")]
    [ProducesResponseType<MatchingRunDto>(StatusCodes.Status202Accepted)]
    public async Task<ActionResult<MatchingRunDto>> EnsureRun(CancellationToken ct)
    {
        var runId = await _sender.Send(new EnsureMatchingRunCommand(), ct);
        return Accepted(new MatchingRunDto(runId));
    }

    /// <summary>
    /// Returns the current user's ranked recommendation list from the latest active matching run.
    /// Returns an empty array when no active run exists.
    /// </summary>
    [HttpGet("recommendations")]
    [ProducesResponseType<IReadOnlyList<MatchRecommendationDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<MatchRecommendationDto>>> GetMyRecommendations(CancellationToken ct)
    {
        var recommendations = await _sender.Send(new GetMyRecommendationsQuery(), ct);
        return Ok(recommendations);
    }

    /// <summary>
    /// Returns the current user's active match if one exists.
    /// Returns 404 Not Found if the user is unmatched.
    /// </summary>
    [HttpGet("my-match")]
    [ProducesResponseType<ActiveMatchDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ActiveMatchDto>> GetMyActiveMatch(CancellationToken ct)
    {
        var match = await _sender.Send(new GetMyActiveMatchQuery(), ct);
        if (match is null)
            return NotFound();

        return Ok(match);
    }

    /// <summary>
    /// Submits a Like or Dislike decision for a recommendation.
    /// Returns 201 with the match ID when a mutual like forms a match; 200 otherwise.
    /// </summary>
    [HttpPost("decisions")]
    [ProducesResponseType<MatchCreatedDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<DecisionRecordedDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> SubmitDecision(
        [FromBody] SubmitDecisionCommand command,
        CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);

        if (result is { MatchFormed: true, MatchId: { } matchId })
            return Created($"/api/matching/matches/{matchId}", new MatchCreatedDto(matchId));

        return Ok(new DecisionRecordedDto(result.MatchFormed));
    }
}


