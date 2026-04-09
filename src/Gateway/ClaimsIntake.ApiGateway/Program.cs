using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using ClaimsIntake.Contracts.DTOs;

var builder = WebApplication.CreateBuilder(args);

// ---------------------------------------------------------------------------
// JWT Authentication
// ---------------------------------------------------------------------------
var jwtSection = builder.Configuration.GetSection("Jwt");
var secretKey = jwtSection["Secret"] ?? throw new InvalidOperationException("Jwt:Secret is required");
var issuer = jwtSection["Issuer"] ?? "claims-intake-gateway";
var audience = jwtSection["Audience"] ?? "claims-intake-spa";
var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = issuer,
            ValidateAudience = true,
            ValidAudience = audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = signingKey,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorization();

// ---------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins("http://localhost:5173", "http://localhost:3000")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// ---------------------------------------------------------------------------
// YARP Reverse Proxy
// ---------------------------------------------------------------------------
builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

// ---------------------------------------------------------------------------
// Swagger
// ---------------------------------------------------------------------------
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Claims Intake Gateway",
        Version = "v1",
        Description = "API Gateway for the Claims Intake Intake Platform"
    });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter your JWT token"
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

// ---------------------------------------------------------------------------
// HttpClient for Rasa
// ---------------------------------------------------------------------------
builder.Services.AddHttpClient("Rasa", client =>
{
    var rasaUrl = builder.Configuration["Services:RasaUrl"] ?? "http://localhost:5005";
    client.BaseAddress = new Uri(rasaUrl);
    client.Timeout = TimeSpan.FromSeconds(30);
});

// ---------------------------------------------------------------------------
// Health Checks
// ---------------------------------------------------------------------------
builder.Services.AddHealthChecks();

var app = builder.Build();

// ---------------------------------------------------------------------------
// Middleware pipeline
// ---------------------------------------------------------------------------
app.UseCors();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseAuthentication();
app.UseAuthorization();

// ---------------------------------------------------------------------------
// Hardcoded demo users
// ---------------------------------------------------------------------------
var demoUsers = new Dictionary<string, (string Password, string Role)>(StringComparer.OrdinalIgnoreCase)
{
    ["adjuster"] = ("demo123", "ClaimsAdjuster"),
    ["admin"] = ("demo123", "Admin")
};

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------
app.MapPost("/api/auth/login", (LoginRequest request) =>
{
    if (!demoUsers.TryGetValue(request.Username, out var user) || user.Password != request.Password)
    {
        return Results.Unauthorized();
    }

    var now = DateTime.UtcNow;
    var expires = now.AddHours(8);

    var claims = new[]
    {
        new Claim(JwtRegisteredClaimNames.Sub, request.Username),
        new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
        new Claim(ClaimTypes.Name, request.Username),
        new Claim(ClaimTypes.Role, user.Role)
    };

    var credentials = new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256);
    var token = new JwtSecurityToken(
        issuer: issuer,
        audience: audience,
        claims: claims,
        notBefore: now,
        expires: expires,
        signingCredentials: credentials);

    var tokenString = new JwtSecurityTokenHandler().WriteToken(token);

    return Results.Ok(new LoginResponse(tokenString, request.Username, user.Role, expires));
})
.WithTags("Auth")
.WithName("Login")
.AllowAnonymous();

// ---------------------------------------------------------------------------
// POST /api/chat  (proxy to Rasa)
// ---------------------------------------------------------------------------
app.MapPost("/api/chat", async (HttpContext context, IHttpClientFactory httpClientFactory) =>
{
    try
    {
        using var reader = new StreamReader(context.Request.Body);
        var body = await reader.ReadToEndAsync();

        using var jsonDoc = JsonDocument.Parse(body);
        var message = jsonDoc.RootElement.GetProperty("message").GetString();
        var sender = context.User.Identity?.Name ?? "anonymous";

        var client = httpClientFactory.CreateClient("Rasa");
        var rasaPayload = JsonSerializer.Serialize(new { sender, message });
        var content = new StringContent(rasaPayload, Encoding.UTF8, "application/json");

        var response = await client.PostAsync("/webhooks/rest/webhook", content);
        response.EnsureSuccessStatusCode();

        var rasaResponse = await response.Content.ReadAsStringAsync();
        return Results.Content(rasaResponse, "application/json");
    }
    catch (HttpRequestException ex)
    {
        return Results.Problem(
            detail: $"Failed to reach Rasa service: {ex.Message}",
            statusCode: StatusCodes.Status502BadGateway);
    }
    catch (JsonException)
    {
        return Results.BadRequest(new { error = "Invalid JSON body. Expected: { \"message\": \"...\" }" });
    }
    catch (KeyNotFoundException)
    {
        return Results.BadRequest(new { error = "Missing 'message' field in request body." });
    }
})
.WithTags("Chat")
.WithName("Chat")
.RequireAuthorization();

// ---------------------------------------------------------------------------
// Health check
// ---------------------------------------------------------------------------
app.MapHealthChecks("/health");

// ---------------------------------------------------------------------------
// YARP reverse proxy (catch-all, must be last)
// ---------------------------------------------------------------------------
app.MapReverseProxy();

app.Run();
