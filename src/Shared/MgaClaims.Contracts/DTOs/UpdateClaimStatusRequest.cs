using System.ComponentModel.DataAnnotations;

namespace MgaClaims.Contracts.DTOs;

public sealed record UpdateClaimStatusRequest(
    [Required] string Status,
    string? Notes);
