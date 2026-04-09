using System.ComponentModel.DataAnnotations;

namespace ClaimsIntake.Contracts.DTOs;

public sealed record LoginRequest(
    [Required] string Username,
    [Required] string Password);

public sealed record LoginResponse(
    string Token,
    string Username,
    string Role,
    DateTime ExpiresAt);
