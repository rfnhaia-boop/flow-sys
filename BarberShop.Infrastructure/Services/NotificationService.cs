using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Infrastructure.Data;

namespace BarberShop.Infrastructure.Services;

public class NotificationService(AppDbContext db) : INotificationService
{
    public async Task NotifyBarberNewAppointment(Guid barberUserId, string clientName, DateTime scheduledAt, string serviceName, CancellationToken ct = default)
    {
        var n = Notification.Create(
            barberUserId,
            NotificationType.AppointmentConfirmed,
            "Novo agendamento recebido!",
            $"{clientName} agendou {serviceName} para {scheduledAt:dd/MM 'às' HH:mm}. Confirme ou cancele na Agenda.",
            actionUrl: "/agenda"
        );
        db.Notifications.Add(n);
        await db.SaveChangesAsync(ct);
    }

    public async Task NotifyClientConfirmed(Guid clientUserId, string barberName, DateTime scheduledAt, string serviceName, CancellationToken ct = default)
    {
        var n = Notification.Create(
            clientUserId,
            NotificationType.AppointmentConfirmed,
            "Agendamento confirmado! ✅",
            $"{barberName} confirmou seu agendamento para {scheduledAt:dd/MM 'às' HH:mm}. Te esperamos!",
            actionUrl: "/appointments"
        );
        db.Notifications.Add(n);
        await db.SaveChangesAsync(ct);
    }

    public async Task NotifyClientCancelled(Guid clientUserId, string barberName, DateTime scheduledAt, CancellationToken ct = default)
    {
        var n = Notification.Create(
            clientUserId,
            NotificationType.AppointmentCancelled,
            "Agendamento cancelado",
            $"Seu agendamento com {barberName} em {scheduledAt:dd/MM 'às' HH:mm} foi cancelado. Que tal reagendar?",
            actionUrl: "/appointments"
        );
        db.Notifications.Add(n);
        await db.SaveChangesAsync(ct);
    }

    public async Task NotifyBarberClientCancelled(Guid barberUserId, string clientName, DateTime scheduledAt, CancellationToken ct = default)
    {
        var n = Notification.Create(
            barberUserId,
            NotificationType.AppointmentCancelled,
            "Agendamento cancelado pelo cliente",
            $"{clientName} cancelou o agendamento de {scheduledAt:dd/MM 'às' HH:mm}. O horário foi liberado.",
            actionUrl: "/agenda"
        );
        db.Notifications.Add(n);
        await db.SaveChangesAsync(ct);
    }

    public async Task NotifyClientReminder(Guid clientUserId, string barberName, string shopName, DateTime scheduledAt, string serviceName, CancellationToken ct = default)
    {
        var n = Notification.Create(
            clientUserId,
            NotificationType.AppointmentConfirmed,
            "Lembrete: seu horário é em breve! ⏰",
            $"Você tem {serviceName} na {shopName} com {barberName} às {scheduledAt:HH:mm} de hoje. Não se esqueça!",
            actionUrl: "/appointments"
        );
        db.Notifications.Add(n);
        await db.SaveChangesAsync(ct);
    }
}
