namespace ClaimsIntake.Contracts.Events;

public sealed record ClaimCreatedEvent(
    int ClaimId,
    string ClaimNumber,
    string PolicyNumber,
    string HolderName,
    string HolderEmail,
    string ClaimType,
    string Description,
    DateOnly IncidentDate,
    DateTimeOffset ReportedAt);
