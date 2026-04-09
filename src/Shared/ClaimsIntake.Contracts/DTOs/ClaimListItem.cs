namespace ClaimsIntake.Contracts.DTOs;

public sealed record ClaimListItem(
    int Id,
    string ClaimNumber,
    string PolicyNumber,
    string HolderName,
    string ClaimType,
    string Status,
    DateOnly IncidentDate,
    DateTimeOffset ReportedDate,
    decimal? EstimatedAmount);
