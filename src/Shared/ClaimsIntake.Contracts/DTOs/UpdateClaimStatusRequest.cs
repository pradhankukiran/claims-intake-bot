using System.ComponentModel.DataAnnotations;

namespace ClaimsIntake.Contracts.DTOs;

public sealed record UpdateClaimStatusRequest(
    [Required] string Status,
    string? Notes);
