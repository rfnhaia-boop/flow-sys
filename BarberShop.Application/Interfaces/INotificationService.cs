namespace BarberShop.Application.Interfaces;

public interface INotificationService
{
    Task NotifyBarberNewAppointment(Guid barberUserId, string clientName, DateTime scheduledAt, string serviceName, CancellationToken ct = default);
    Task NotifyClientConfirmed(Guid clientUserId, string barberName, DateTime scheduledAt, string serviceName, CancellationToken ct = default);
    Task NotifyClientCancelled(Guid clientUserId, string barberName, DateTime scheduledAt, CancellationToken ct = default);
    Task NotifyBarberClientCancelled(Guid barberUserId, string clientName, DateTime scheduledAt, CancellationToken ct = default);
    Task NotifyClientReminder(Guid clientUserId, string barberName, string shopName, DateTime scheduledAt, string serviceName, CancellationToken ct = default);
}
