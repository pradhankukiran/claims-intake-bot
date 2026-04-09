namespace ClaimsIntake.ClaimsService.Entities;

public sealed class ClaimEvent
{
    public int Id { get; set; }
    public int ClaimId { get; set; }
    public required string EventType { get; set; }
    public required string Description { get; set; }
    public required string Actor { get; set; }
    public DateTimeOffset OccurredAtUtc { get; set; }

    public Claim Claim { get; set; } = null!;
}
