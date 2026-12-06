namespace StableFit.Application.Exceptions;

/// <summary>
/// A paid external API (e.g. Spoonacular) refused the request because our daily quota is used
/// up. Maps to 503 with the error code QUOTA_EXCEEDED (the ProblemDetails title), so clients can
/// tell "try again tomorrow" apart from a short outage (SERVICE_UNAVAILABLE).
/// </summary>
public sealed class QuotaExceededException : BaseException
{
    public const string Code = "QUOTA_EXCEEDED";

    public QuotaExceededException(string message)
        : base(message, 503, Code)
    {
    }
}
