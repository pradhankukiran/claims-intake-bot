namespace ClaimsIntake.ClaimsService.Entities;

public sealed class Policy
{
    public int Id { get; set; }
    public required string PolicyNumber { get; set; }
    public required string HolderName { get; set; }
    public required string HolderEmail { get; set; }
    public required string PolicyType { get; set; }
    public DateOnly EffectiveDate { get; set; }
    public DateOnly ExpirationDate { get; set; }
    public decimal PremiumAmount { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<Claim> Claims { get; set; } = [];
}
