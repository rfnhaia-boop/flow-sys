using BarberShop.Domain.Enums;
using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.API.Services;

public class OrderExpiryHostedService(IServiceScopeFactory scopeFactory, ILogger<OrderExpiryHostedService> logger) : BackgroundService
{
    private static readonly TimeSpan PendingTimeout = TimeSpan.FromMinutes(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await ExpirePendingOrders(stoppingToken);
            await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
        }
    }

    private async Task ExpirePendingOrders(CancellationToken ct)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var cutoff = DateTime.UtcNow - PendingTimeout;

            var expiredOrderIds = await db.Orders
                .Where(o => o.Status == OrderStatus.Pending && o.CreatedAt < cutoff)
                .Select(o => o.Id)
                .ToListAsync(ct);

            if (expiredOrderIds.Count == 0) return;

            await using var transaction = await db.Database.BeginTransactionAsync(ct);

            var expiredCount = 0;
            foreach (var orderId in expiredOrderIds)
            {
                // Só o processo que vencer a transição Pending -> Cancelled devolve estoque.
                // Um pedido pago em paralelo deixa de atender a condição e não é alterado.
                var cancelled = await db.Orders
                    .Where(o => o.Id == orderId && o.Status == OrderStatus.Pending)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(o => o.Status, OrderStatus.Cancelled)
                        .SetProperty(o => o.UpdatedAt, DateTime.UtcNow), ct);
                if (cancelled == 0) continue;

                var items = await db.OrderItems
                    .Include(i => i.Product)
                    .Where(i => i.OrderId == orderId)
                    .ToListAsync(ct);
                foreach (var item in items)
                {
                    item.Product?.RestoreStock(item.Quantity);
                }
                expiredCount++;
            }

            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);

            logger.LogInformation("Expired {Count} pending orders and restored their stock.", expiredCount);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger.LogError(ex, "Error expiring pending orders.");
        }
    }
}
