namespace ClaimsIntake.ClaimsService.Entities;

public sealed class Claim
{
    public int Id { get; set; }
    public required string ClaimNumber { get; set; }
    public int PolicyId { get; set; }
    public required string ClaimType { get; set; }
    public required string Status { get; set; }
    public required string Description { get; set; }
    public DateOnly IncidentDate { get; set; }
    public DateTimeOffset ReportedDate { get; set; }
    public decimal? EstimatedAmount { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public Policy Policy { get; set; } = null!;
    public ICollection<ClaimEvent> Events { get; set; } = [];
}
