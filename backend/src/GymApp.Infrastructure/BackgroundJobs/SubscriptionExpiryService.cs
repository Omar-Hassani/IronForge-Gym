using GymApp.Application.Common.Interfaces;
using GymApp.Domain.Enums;
using GymApp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace GymApp.Infrastructure.BackgroundJobs;

/// <summary>
/// Marks active subscriptions whose end date has passed as Expired. Runs at startup and then hourly.
/// (Business queries also check dates directly, so the UI is correct even between runs.)
/// </summary>
public class SubscriptionExpiryService(IServiceScopeFactory scopeFactory, ILogger<SubscriptionExpiryService> logger)
    : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        do
        {
            try
            {
                await ExpireAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Failed to expire subscriptions");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task ExpireAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var today = scope.ServiceProvider.GetRequiredService<IDateTimeProvider>().Today;
        var now = DateTime.UtcNow;

        var count = await db.Subscriptions
            .Where(s => s.Status == SubscriptionStatus.Active && s.EndDate < today)
            .ExecuteUpdateAsync(s => s
                .SetProperty(x => x.Status, SubscriptionStatus.Expired)
                .SetProperty(x => x.UpdatedAt, now), ct);

        if (count > 0) logger.LogInformation("Expired {Count} subscription(s)", count);
    }
}
