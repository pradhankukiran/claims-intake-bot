using System.ComponentModel.DataAnnotations;

namespace ClaimsIntake.Contracts.DTOs;

public sealed record CreateClaimRequest(
    [Required] string PolicyNumber,
    [Required] string ClaimType,
    [Required] string Description,
    [Required] DateOnly IncidentDate,
    decimal? EstimatedAmount);
