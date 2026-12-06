namespace StableFit.Application.Exceptions;

/// <summary>
/// An external service the request depends on (e.g. OpenStreetMap Overpass) did not answer
/// usefully. Maps to 503 Service Unavailable: the request was fine, try again later.
/// </summary>
public sealed class ServiceUnavailableException : BaseException
{
    public ServiceUnavailableException(string message)
        : base(message, 503, "SERVICE_UNAVAILABLE")
    {
    }
}
