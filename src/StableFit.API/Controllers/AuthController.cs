using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StableFit.Application.Auth.Commands.Login;
using StableFit.Application.Auth.Commands.Register;
using StableFit.Application.Auth.DTOs;
using StableFit.Application.Exceptions;

namespace StableFit.API.Controllers;

[ApiController]
// Untyped error responses (the JWT challenge 401) have an empty body; [ApiController] would
// otherwise document them as ProblemDetails. Typed ones keep their declared type.
[ProducesErrorResponseType(typeof(void))]
[Route("api/auth")]
public sealed class AuthController : ControllerBase
{
    private readonly ISender _sender;
    private readonly IConfiguration _configuration;

    public AuthController(ISender sender, IConfiguration configuration)
    {
        _sender = sender;
        _configuration = configuration;
    }

    /// <summary>Registers a new user and sets an auth cookie.</summary>
    /// <response code="201">Account created; the auth cookie is set.</response>
    /// <response code="400">Validation failed.</response>
    /// <response code="409">Identity rejected the account (email or username taken, password rules).</response>
    [HttpPost("register")]
    [ProducesResponseType<AuthUserDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AuthUserDto>> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        var command = new RegisterCommand(request.Email, request.Password, request.Username);
        var result = await _sender.Send(command, ct);

        SetAuthCookie(result.AccessToken);

        return Created("/api/auth/me", new AuthUserDto(result.UserId, result.Email, result.Username));
    }

    /// <summary>Logs in and sets an auth cookie.</summary>
    /// <response code="200">Signed in; the auth cookie is set.</response>
    /// <response code="400">Validation failed.</response>
    /// <response code="401">Wrong email or password.</response>
    [HttpPost("login")]
    [ProducesResponseType<AuthUserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<AuthUserDto>> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var command = new LoginCommand(request.Email, request.Password);
        var result = await _sender.Send(command, ct);

        SetAuthCookie(result.AccessToken);

        return Ok(new AuthUserDto(result.UserId, result.Email, result.Username));
    }

    /// <summary>Clears the auth cookie.</summary>
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public IActionResult Logout()
    {
        Response.Cookies.Delete("sf_access_token");
        return NoContent();
    }

    /// <summary>Returns the signed-in user, read from the token's claims.</summary>
    /// <response code="200">The signed-in user.</response>
    /// <response code="401">No valid auth cookie (empty body from the JWT challenge).</response>
    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType<AuthUserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public ActionResult<AuthUserDto> Me()
    {
        var userId = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        var email = User.FindFirstValue(JwtRegisteredClaimNames.Email);
        var username = User.FindFirstValue(JwtRegisteredClaimNames.UniqueName);

        // Every token we issue carries all three claims; one without them is not a usable session.
        if (userId is null || email is null || username is null)
            throw new UnauthorizedException("Token is missing user claims.");

        return Ok(new AuthUserDto(userId, email, username));
    }

    private void SetAuthCookie(string token)
    {
        var expiryMinutes = GetExpiryMinutes();

        Response.Cookies.Append("sf_access_token", token, new CookieOptions
        {
            HttpOnly  = true,
            Secure    = true,           // Program.cs (CookiePolicyOptions) drops it on plain-HTTP requests in Development
            SameSite  = SameSiteMode.Strict,
            Expires   = DateTimeOffset.UtcNow.AddMinutes(expiryMinutes)
        });
    }

    private int GetExpiryMinutes()
    {
        const int defaultMinutes = 60;
        return int.TryParse(_configuration["Jwt:ExpiryMinutes"], out var m) ? m : defaultMinutes;
    }
}
