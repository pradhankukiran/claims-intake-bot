using Microsoft.EntityFrameworkCore;
using ClaimsIntake.ClaimsService.Entities;

namespace ClaimsIntake.ClaimsService.Data;

public static class SeedData
{
    public static async Task EnsureSeededAsync(ClaimsDbContext db)
    {
        if (await db.Policies.AnyAsync())
            return;

        // ── Policies ────────────────────────────────────────────────
        var policies = new List<Policy>
        {
            new()
            {
                PolicyNumber = "POL-2025-001",
                HolderName = "Alice Johnson",
                HolderEmail = "alice.johnson@example.com",
                PolicyType = "auto",
                EffectiveDate = new DateOnly(2025, 1, 1),
                ExpirationDate = new DateOnly(2026, 1, 1),
                PremiumAmount = 1200m,
                IsActive = true,
            },
            new()
            {
                PolicyNumber = "POL-2025-002",
                HolderName = "Bob Martinez",
                HolderEmail = "bob.martinez@example.com",
                PolicyType = "home",
                EffectiveDate = new DateOnly(2025, 3, 15),
                ExpirationDate = new DateOnly(2026, 3, 15),
                PremiumAmount = 2400m,
                IsActive = true,
            },
            new()
            {
                PolicyNumber = "POL-2025-003",
                HolderName = "Carol Williams",
                HolderEmail = "carol.williams@example.com",
                PolicyType = "auto",
                EffectiveDate = new DateOnly(2025, 6, 1),
                ExpirationDate = new DateOnly(2026, 6, 1),
                PremiumAmount = 980m,
                IsActive = true,
            },
            new()
            {
                PolicyNumber = "POL-2025-004",
                HolderName = "David Chen",
                HolderEmail = "david.chen@example.com",
                PolicyType = "commercial",
                EffectiveDate = new DateOnly(2025, 2, 1),
                ExpirationDate = new DateOnly(2026, 2, 1),
                PremiumAmount = 5500m,
                IsActive = true,
            },
            new()
            {
                PolicyNumber = "POL-2025-005",
                HolderName = "Eva Thompson",
                HolderEmail = "eva.thompson@example.com",
                PolicyType = "home",
                EffectiveDate = new DateOnly(2024, 11, 1),
                ExpirationDate = new DateOnly(2025, 11, 1),
                PremiumAmount = 1800m,
                IsActive = true,
            },
        };

        await db.Policies.AddRangeAsync(policies);
        await db.SaveChangesAsync();

        // ── Claims ──────────────────────────────────────────────────
        var claim1 = new Claim
        {
            ClaimNumber = "CLM-20250315-0001",
            PolicyId = policies[0].Id,
            ClaimType = "auto_collision",
            Status = "submitted",
            Description = "Rear-ended at traffic light. Bumper and trunk damage.",
            IncidentDate = new DateOnly(2025, 3, 15),
            ReportedDate = new DateTimeOffset(2025, 3, 15, 14, 30, 0, TimeSpan.Zero),
            EstimatedAmount = 3500m,
        };

        var claim2 = new Claim
        {
            ClaimNumber = "CLM-20250320-0002",
            PolicyId = policies[1].Id,
            ClaimType = "home_water",
            Status = "under_review",
            Description = "Basement flooding from burst pipe during winter freeze.",
            IncidentDate = new DateOnly(2025, 3, 20),
            ReportedDate = new DateTimeOffset(2025, 3, 20, 9, 15, 0, TimeSpan.Zero),
            EstimatedAmount = 12000m,
        };

        var claim3 = new Claim
        {
            ClaimNumber = "CLM-20250401-0003",
            PolicyId = policies[3].Id,
            ClaimType = "commercial_liability",
            Status = "approved",
            Description = "Customer slip and fall incident in main retail area.",
            IncidentDate = new DateOnly(2025, 4, 1),
            ReportedDate = new DateTimeOffset(2025, 4, 1, 11, 0, 0, TimeSpan.Zero),
            EstimatedAmount = 8500m,
        };

        await db.Claims.AddRangeAsync(claim1, claim2, claim3);
        await db.SaveChangesAsync();

        // ── Claim Events ────────────────────────────────────────────
        var events = new List<ClaimEvent>
        {
            // Claim 1: submitted
            new()
            {
                ClaimId = claim1.Id,
                EventType = "claim_submitted",
                Description = "Claim submitted by policyholder.",
                Actor = "system",
                OccurredAtUtc = new DateTimeOffset(2025, 3, 15, 14, 30, 0, TimeSpan.Zero),
            },

            // Claim 2: submitted -> under_review
            new()
            {
                ClaimId = claim2.Id,
                EventType = "claim_submitted",
                Description = "Claim submitted by policyholder.",
                Actor = "system",
                OccurredAtUtc = new DateTimeOffset(2025, 3, 20, 9, 15, 0, TimeSpan.Zero),
            },
            new()
            {
                ClaimId = claim2.Id,
                EventType = "status_changed",
                Description = "Status changed from submitted to under_review.",
                Actor = "adjuster:maria.garcia",
                OccurredAtUtc = new DateTimeOffset(2025, 3, 21, 10, 0, 0, TimeSpan.Zero),
            },

            // Claim 3: submitted -> under_review -> approved
            new()
            {
                ClaimId = claim3.Id,
                EventType = "claim_submitted",
                Description = "Claim submitted by policyholder.",
                Actor = "system",
                OccurredAtUtc = new DateTimeOffset(2025, 4, 1, 11, 0, 0, TimeSpan.Zero),
            },
            new()
            {
                ClaimId = claim3.Id,
                EventType = "status_changed",
                Description = "Status changed from submitted to under_review.",
                Actor = "adjuster:james.wilson",
                OccurredAtUtc = new DateTimeOffset(2025, 4, 2, 8, 45, 0, TimeSpan.Zero),
            },
            new()
            {
                ClaimId = claim3.Id,
                EventType = "status_changed",
                Description = "Status changed from under_review to approved.",
                Actor = "adjuster:james.wilson",
                OccurredAtUtc = new DateTimeOffset(2025, 4, 5, 16, 20, 0, TimeSpan.Zero),
            },
        };

        await db.ClaimEvents.AddRangeAsync(events);
        await db.SaveChangesAsync();
    }
}
