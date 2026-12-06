namespace StableFit.Application.Auth.DTOs;

/// <summary>
/// The signed-in user as returned by register, login and me. Never carries the token:
/// that only travels in the HttpOnly <c>sf_access_token</c> cookie.
/// </summary>
public sealed record AuthUserDto(string UserId, string Email, string Username);
