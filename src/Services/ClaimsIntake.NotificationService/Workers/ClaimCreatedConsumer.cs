using System.Text;
using System.Text.Json;
using ClaimsIntake.Contracts.Events;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;

namespace ClaimsIntake.NotificationService.Workers;

public sealed class ClaimCreatedConsumer : BackgroundService, IAsyncDisposable
{
    private readonly IConfiguration _config;
    private readonly ILogger<ClaimCreatedConsumer> _logger;

    private IConnection? _connection;
    private IChannel? _channel;

    private const string ExchangeName = "claims.exchange";
    private const string QueueName = "notifications.claim.created";
    private const string RoutingKey = "claim.created";

    public ClaimCreatedConsumer(IConfiguration config, ILogger<ClaimCreatedConsumer> logger)
    {
        _config = config;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var factory = new ConnectionFactory
        {
            HostName = _config["RabbitMq:Host"] ?? "localhost",
            Port = int.Parse(_config["RabbitMq:Port"] ?? "5672"),
            UserName = _config["RabbitMq:Username"] ?? "guest",
            Password = _config["RabbitMq:Password"] ?? "guest",
        };

        _connection = await factory.CreateConnectionAsync(stoppingToken);
        _channel = await _connection.CreateChannelAsync(cancellationToken: stoppingToken);

        await _channel.ExchangeDeclareAsync(
            exchange: ExchangeName,
            type: ExchangeType.Topic,
            durable: true,
            autoDelete: false,
            cancellationToken: stoppingToken);

        await _channel.QueueDeclareAsync(
            queue: QueueName,
            durable: true,
            exclusive: false,
            autoDelete: false,
            cancellationToken: stoppingToken);

        await _channel.QueueBindAsync(
            queue: QueueName,
            exchange: ExchangeName,
            routingKey: RoutingKey,
            cancellationToken: stoppingToken);

        var consumer = new AsyncEventingBasicConsumer(_channel);
        consumer.ReceivedAsync += async (_, ea) =>
        {
            try
            {
                var body = Encoding.UTF8.GetString(ea.Body.ToArray());
                var evt = JsonSerializer.Deserialize<ClaimCreatedEvent>(body);

                if (evt is not null)
                {
                    _logger.LogInformation(
                        "[NOTIFICATION] New claim {ClaimNumber} filed by {HolderName} ({HolderEmail}) for {ClaimType}: {Description}",
                        evt.ClaimNumber,
                        evt.HolderName,
                        evt.HolderEmail,
                        evt.ClaimType,
                        evt.Description);
                }
                else
                {
                    _logger.LogWarning("Received null after deserializing ClaimCreatedEvent; message acked to prevent poison loop");
                }
            }
            catch (JsonException ex)
            {
                _logger.LogError(ex, "Failed to deserialize ClaimCreatedEvent; message acked to prevent poison loop");
            }

            await _channel.BasicAckAsync(ea.DeliveryTag, multiple: false);
        };

        await _channel.BasicConsumeAsync(
            queue: QueueName,
            autoAck: false,
            consumer: consumer,
            cancellationToken: stoppingToken);

        _logger.LogInformation(
            "ClaimCreatedConsumer listening on queue {Queue} (exchange {Exchange}, key {RoutingKey})",
            QueueName, ExchangeName, RoutingKey);

        // Keep the service alive until cancellation is requested
        var tcs = new TaskCompletionSource<bool>();
        stoppingToken.Register(() => tcs.TrySetResult(true));
        await tcs.Task;
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        _logger.LogInformation("ClaimCreatedConsumer shutting down");
        await DisposeAsyncCore();
        await base.StopAsync(cancellationToken);
    }

    public async ValueTask DisposeAsync()
    {
        await DisposeAsyncCore();
        GC.SuppressFinalize(this);
    }

    private async Task DisposeAsyncCore()
    {
        if (_channel is { IsOpen: true })
            await _channel.CloseAsync();

        if (_connection is { IsOpen: true })
            await _connection.CloseAsync();

        _channel = null;
        _connection = null;
    }
}
