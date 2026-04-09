using Microsoft.EntityFrameworkCore;
using ClaimsIntake.ClaimsService.Entities;

namespace ClaimsIntake.ClaimsService.Data;

public sealed class ClaimsDbContext(DbContextOptions<ClaimsDbContext> options)
    : DbContext(options)
{
    public DbSet<Policy> Policies => Set<Policy>();
    public DbSet<Claim> Claims => Set<Claim>();
    public DbSet<ClaimEvent> ClaimEvents => Set<ClaimEvent>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Policy>(entity =>
        {
            entity.ToTable("policies");

            entity.HasIndex(e => e.PolicyNumber).IsUnique();
            entity.HasIndex(e => e.HolderName);

            entity.Property(e => e.PremiumAmount).HasPrecision(12, 2);
        });

        modelBuilder.Entity<Claim>(entity =>
        {
            entity.ToTable("claims");

            entity.HasIndex(e => e.ClaimNumber).IsUnique();
            entity.HasIndex(e => e.PolicyId);
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.ReportedDate);

            entity.Property(e => e.EstimatedAmount).HasPrecision(12, 2);

            entity.HasOne(e => e.Policy)
                .WithMany(p => p.Claims)
                .HasForeignKey(e => e.PolicyId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ClaimEvent>(entity =>
        {
            entity.ToTable("claim_events");

            entity.HasIndex(e => e.ClaimId);
        });
    }
}
