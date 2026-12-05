using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StableFit.Application.Exercise.Commands.AnalyzeExercise;
using StableFit.Application.Exercise.DTOs;

namespace StableFit.API.Controllers;

[ApiController]
// Untyped error responses (the JWT challenge 401) have an empty body; [ApiController] would
// otherwise document them as ProblemDetails. Typed ones keep their declared type.
[ProducesErrorResponseType(typeof(void))]
[Route("api/exercise")]
[Authorize]
[ProducesResponseType(StatusCodes.Status401Unauthorized)] // JWT challenge: empty body
public sealed class ExerciseController : ControllerBase
{
    private readonly ISender _sender;

    public ExerciseController(ISender sender)
    {
        _sender = sender;
    }

    [HttpPost("analyze")]
    [RequestSizeLimit(100 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 100 * 1024 * 1024)]
    [ProducesResponseType<ExerciseAnalysisDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ExerciseAnalysisDto>> Analyze(
        IFormFile file,
        [FromForm] string exerciseType,
        CancellationToken ct)
    {
        using var ms = new MemoryStream();
        await file.CopyToAsync(ms, ct);

        var command = new AnalyzeExerciseCommand
        {
            VideoBytes = ms.ToArray(),
            FileName = file.FileName,
            ExerciseType = exerciseType
        };

        var result = await _sender.Send(command, ct);
        return Ok(result);
    }
}
