namespace ClaimsIntake.Contracts.DTOs;

public sealed record PolicyResponse(
    int Id,
    string PolicyNumber,
    string HolderName,
    string HolderEmail,
    string PolicyType,
    DateOnly EffectiveDate,
    DateOnly ExpirationDate,
    decimal PremiumAmount,
    bool IsActive);
