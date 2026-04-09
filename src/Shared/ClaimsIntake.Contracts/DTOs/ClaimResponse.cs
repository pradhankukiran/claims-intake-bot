namespace ClaimsIntake.Contracts.DTOs;

public sealed record ClaimResponse(
    int Id,
    string ClaimNumber,
    string PolicyNumber,
    string HolderName,
    string ClaimType,
    string Status,
    string Description,
    DateOnly IncidentDate,
    DateTimeOffset ReportedDate,
    decimal? EstimatedAmount,
    List<ClaimEventResponse>? Events = null);

public sealed record ClaimEventResponse(
    int Id,
    string EventType,
    string Description,
    string Actor,
    DateTimeOffset OccurredAtUtc);
