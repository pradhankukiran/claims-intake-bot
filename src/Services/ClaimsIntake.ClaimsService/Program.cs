using Microsoft.EntityFrameworkCore;
using ClaimsIntake.ClaimsService.Data;
using ClaimsIntake.ClaimsService.Entities;
using ClaimsIntake.ClaimsService.Services;
using ClaimsIntake.Contracts.DTOs;
using ClaimsIntake.Contracts.Events;

var builder = WebApplication.CreateBuilder(args);

// ── Database ────────────────────────────────────────────────────────
builder.Services.AddDbContext<ClaimsDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("ClaimsDb"))
           .UseSnakeCaseNamingConvention());

// ── RabbitMQ Publisher ──────────────────────────────────────────────
builder.Services.AddSingleton(sp =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    var logger = sp.GetRequiredService<ILogger<RabbitMqPublisher>>();
    return RabbitMqPublisher.CreateAsync(config, logger).GetAwaiter().GetResult();
});

// ── Swagger ─────────────────────────────────────────────────────────
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new() { Title = "Claims Intake Service", Version = "v1" });
});

// ── Health Checks ───────────────────────────────────────────────────
builder.Services.AddHealthChecks()
    .AddNpgSql(builder.Configuration.GetConnectionString("ClaimsDb")!);

var app = builder.Build();

// ── Middleware ───────────────────────────────────────────────────────
app.UseSwagger();
app.UseSwaggerUI();

// ── Database initialization ─────────────────────────────────────────
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ClaimsDbContext>();
    await db.Database.EnsureCreatedAsync();
    await SeedData.EnsureSeededAsync(db);
}

// ── Valid status transitions ────────────────────────────────────────
var validTransitions = new Dictionary<string, string[]>
{
    ["submitted"] = ["under_review"],
    ["under_review"] = ["approved", "denied"],
    ["approved"] = ["closed"],
    ["denied"] = ["closed"],
    ["closed"] = [],
};

// ═══════════════════════════════════════════════════════════════════
// Endpoints
// ═══════════════════════════════════════════════════════════════════

var claims = app.MapGroup("/api/claims").WithTags("Claims");
var policies = app.MapGroup("/api/policies").WithTags("Policies");

// ── POST /api/claims ────────────────────────────────────────────────
claims.MapPost("/", async (CreateClaimRequest req, ClaimsDbContext db, RabbitMqPublisher mq) =>
{
    var policy = await db.Policies.FirstOrDefaultAsync(p => p.PolicyNumber == req.PolicyNumber);
    if (policy is null)
        return Results.NotFound(new { error = $"Policy '{req.PolicyNumber}' not found." });

    if (!policy.IsActive)
        return Results.BadRequest(new { error = $"Policy '{req.PolicyNumber}' is not active." });

    var claimNumber = $"CLM-{DateTime.UtcNow:yyyyMMdd}-{Random.Shared.Next(1000, 9999)}";

    var claim = new Claim
    {
        ClaimNumber = claimNumber,
        PolicyId = policy.Id,
        ClaimType = req.ClaimType,
        Status = "submitted",
        Description = req.Description,
        IncidentDate = req.IncidentDate,
        EstimatedAmount = req.EstimatedAmount,
    };

    db.Claims.Add(claim);
    await db.SaveChangesAsync();

    var evt = new ClaimEvent
    {
        ClaimId = claim.Id,
        EventType = "claim_submitted",
        Description = "Claim submitted by policyholder.",
        Actor = "system",
        OccurredAtUtc = DateTimeOffset.UtcNow,
    };
    db.ClaimEvents.Add(evt);
    await db.SaveChangesAsync();

    await mq.PublishAsync(new ClaimCreatedEvent(
        ClaimId: claim.Id,
        ClaimNumber: claim.ClaimNumber,
        PolicyNumber: policy.PolicyNumber,
        HolderName: policy.HolderName,
        HolderEmail: policy.HolderEmail,
        ClaimType: claim.ClaimType,
        Description: claim.Description,
        IncidentDate: claim.IncidentDate,
        ReportedAt: claim.ReportedDate));

    return Results.Created($"/api/claims/{claim.Id}", new ClaimResponse(
        claim.Id, claim.ClaimNumber, policy.PolicyNumber, policy.HolderName,
        claim.ClaimType, claim.Status, claim.Description, claim.IncidentDate,
        claim.ReportedDate, claim.EstimatedAmount));
})
.WithName("CreateClaim")
.Produces<ClaimResponse>(StatusCodes.Status201Created)
.ProducesValidationProblem();

// ── GET /api/claims ─────────────────────────────────────────────────
claims.MapGet("/", async (string? status, ClaimsDbContext db) =>
{
    var query = db.Claims
        .Include(c => c.Policy)
        .AsQueryable();

    if (!string.IsNullOrWhiteSpace(status))
        query = query.Where(c => c.Status == status);

    var results = await query
        .OrderByDescending(c => c.ReportedDate)
        .Select(c => new ClaimListItem(
            c.Id, c.ClaimNumber, c.Policy.PolicyNumber, c.Policy.HolderName,
            c.ClaimType, c.Status, c.IncidentDate, c.ReportedDate, c.EstimatedAmount))
        .ToListAsync();

    return Results.Ok(results);
})
.WithName("ListClaims")
.Produces<List<ClaimListItem>>();

// ── GET /api/claims/{id} ────────────────────────────────────────────
claims.MapGet("/{id:int}", async (int id, ClaimsDbContext db) =>
{
    var claim = await db.Claims
        .Include(c => c.Policy)
        .Include(c => c.Events.OrderBy(e => e.OccurredAtUtc))
        .FirstOrDefaultAsync(c => c.Id == id);

    if (claim is null)
        return Results.NotFound(new { error = $"Claim with ID {id} not found." });

    var events = claim.Events.Select(e => new ClaimEventResponse(
        e.Id, e.EventType, e.Description, e.Actor, e.OccurredAtUtc)).ToList();

    return Results.Ok(new ClaimResponse(
        claim.Id, claim.ClaimNumber, claim.Policy.PolicyNumber, claim.Policy.HolderName,
        claim.ClaimType, claim.Status, claim.Description, claim.IncidentDate,
        claim.ReportedDate, claim.EstimatedAmount, events));
})
.WithName("GetClaim")
.Produces<ClaimResponse>()
.Produces(StatusCodes.Status404NotFound);

// ── PATCH /api/claims/{id}/status ───────────────────────────────────
claims.MapPatch("/{id:int}/status", async (int id, UpdateClaimStatusRequest req, ClaimsDbContext db) =>
{
    var claim = await db.Claims
        .Include(c => c.Policy)
        .FirstOrDefaultAsync(c => c.Id == id);

    if (claim is null)
        return Results.NotFound(new { error = $"Claim with ID {id} not found." });

    var newStatus = req.Status.ToLowerInvariant();

    if (!validTransitions.TryGetValue(claim.Status, out var allowed) || !allowed.Contains(newStatus))
        return Results.BadRequest(new { error = $"Cannot transition from '{claim.Status}' to '{newStatus}'." });

    var previousStatus = claim.Status;
    claim.Status = newStatus;
    claim.UpdatedAtUtc = DateTimeOffset.UtcNow;

    var evt = new ClaimEvent
    {
        ClaimId = claim.Id,
        EventType = "status_changed",
        Description = $"Status changed from {previousStatus} to {newStatus}." +
                      (string.IsNullOrWhiteSpace(req.Notes) ? "" : $" Notes: {req.Notes}"),
        Actor = "adjuster",
        OccurredAtUtc = DateTimeOffset.UtcNow,
    };
    db.ClaimEvents.Add(evt);
    await db.SaveChangesAsync();

    return Results.Ok(new ClaimResponse(
        claim.Id, claim.ClaimNumber, claim.Policy.PolicyNumber, claim.Policy.HolderName,
        claim.ClaimType, claim.Status, claim.Description, claim.IncidentDate,
        claim.ReportedDate, claim.EstimatedAmount));
})
.WithName("UpdateClaimStatus")
.Produces<ClaimResponse>()
.Produces(StatusCodes.Status404NotFound)
.ProducesValidationProblem();

// ── GET /api/policies ───────────────────────────────────────────────
policies.MapGet("/", async (ClaimsDbContext db) =>
{
    var results = await db.Policies
        .OrderBy(p => p.PolicyNumber)
        .Select(p => new PolicyResponse(
            p.Id, p.PolicyNumber, p.HolderName, p.HolderEmail,
            p.PolicyType, p.EffectiveDate, p.ExpirationDate,
            p.PremiumAmount, p.IsActive))
        .ToListAsync();

    return Results.Ok(results);
})
.WithName("ListPolicies")
.Produces<List<PolicyResponse>>();

// ── GET /api/policies/{policyNumber} ────────────────────────────────
policies.MapGet("/{policyNumber}", async (string policyNumber, ClaimsDbContext db) =>
{
    var policy = await db.Policies
        .FirstOrDefaultAsync(p => p.PolicyNumber == policyNumber);

    if (policy is null)
        return Results.NotFound(new { error = $"Policy '{policyNumber}' not found." });

    return Results.Ok(new PolicyResponse(
        policy.Id, policy.PolicyNumber, policy.HolderName, policy.HolderEmail,
        policy.PolicyType, policy.EffectiveDate, policy.ExpirationDate,
        policy.PremiumAmount, policy.IsActive));
})
.WithName("GetPolicy")
.Produces<PolicyResponse>()
.Produces(StatusCodes.Status404NotFound);

// ── Health ──────────────────────────────────────────────────────────
app.MapHealthChecks("/health");

app.Run();
