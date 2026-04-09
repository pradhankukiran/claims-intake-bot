using ClaimsIntake.NotificationService.Workers;

var builder = Host.CreateApplicationBuilder(args);
builder.Services.AddHostedService<ClaimCreatedConsumer>();

var host = builder.Build();
await host.RunAsync();
