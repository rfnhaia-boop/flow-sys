using BarberShop.Application.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.API.Services;

public class ReminderHostedService(IServiceScopeFactory scopeFactory, ILogger<ReminderHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await SendReminders(stoppingToken);
            await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
        }
    }

    private async Task SendReminders(CancellationToken ct)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var notificationService = scope.ServiceProvider.GetRequiredService<INotificationService>();

            var now = DateTime.UtcNow;
            var windowStart = now.AddMinutes(45);
            var windowEnd = now.AddMinutes(75);

            var appointments = await db.Appointments
                .Include(a => a.ClientProfile).ThenInclude(c => c.User)
                .Include(a => a.BarberProfile)
                .Include(a => a.Service)
                .Where(a =>
                    !a.ReminderSent &&
                    a.IsActive &&
                    a.Status != Domain.Enums.AppointmentStatus.Cancelled &&
                    a.Status != Domain.Enums.AppointmentStatus.Completed &&
                    a.ScheduledAt >= windowStart &&
                    a.ScheduledAt <= windowEnd)
                .ToListAsync(ct);

            foreach (var appt in appointments)
            {
                var clientUserId = appt.ClientProfile?.UserId;
                if (clientUserId == null) continue;

                await notificationService.NotifyClientReminder(
                    clientUserId.Value,
                    appt.BarberProfile?.BarberName ?? "",
                    appt.BarberProfile?.ShopName ?? "",
                    appt.ScheduledAt,
                    appt.Service?.Name ?? "",
                    ct);

                appt.MarkReminderSent();
                db.Appointments.Update(appt);
            }

            if (appointments.Count > 0)
            {
                await db.SaveChangesAsync(ct);
                logger.LogInformation("Sent {Count} appointment reminders.", appointments.Count);
            }
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            logger.LogError(ex, "Error sending appointment reminders.");
        }
    }
}
