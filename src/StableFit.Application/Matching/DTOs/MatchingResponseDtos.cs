namespace StableFit.Application.Matching.DTOs;

/// <summary>Response of <c>POST /api/matching/run/ensure</c>.</summary>
public sealed record MatchingRunDto(Guid RunId);

/// <summary>Response of <c>POST /api/matching/decisions</c> when a mutual like formed a match (201).</summary>
public sealed record MatchCreatedDto(Guid MatchId);

/// <summary>Response of <c>POST /api/matching/decisions</c> when no match was formed (200).</summary>
public sealed record DecisionRecordedDto(bool MatchFormed);
