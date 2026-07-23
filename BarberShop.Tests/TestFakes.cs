using BarberShop.Application.Interfaces;

namespace BarberShop.Tests;

// Fakes sem I/O — os testes de motor de disponibilidade não devem depender de HTTP externo
// (WhatsApp) nem de efeitos colaterais de notificação; só precisam não quebrar o fluxo.
public class FakeWhatsAppService : IWhatsAppService
{
    // Registra as chamadas de cancelamento pra teste poder confirmar "foi chamado com esses dados",
    // e permite simular falha (ThrowOnCancellation) sem depender de HTTP de verdade.
    public List<(string Phone, string ClientName, DateTime ScheduledAt)> CancellationCalls { get; } = [];
    public bool ThrowOnCancellation { get; set; }

    public Task SendConfirmationAsync(string phone, string clientName, string barberName, DateTime scheduledAt, string serviceName) => Task.CompletedTask;
    public Task SendReminderAsync(string phone, string clientName, string barberName, DateTime scheduledAt) => Task.CompletedTask;

    public Task SendCancellationAsync(string phone, string clientName, DateTime scheduledAt)
    {
        CancellationCalls.Add((phone, clientName, scheduledAt));
        if (ThrowOnCancellation) throw new InvalidOperationException("Falha simulada de envio de WhatsApp.");
        return Task.CompletedTask;
    }

    public string GetWhatsAppLink(string phone, string message) => string.Empty;
}

public class FakeNotificationService : INotificationService
{
    public Task NotifyBarberNewAppointment(Guid barberUserId, string clientName, DateTime scheduledAt, string serviceName, CancellationToken ct = default) => Task.CompletedTask;
    public Task NotifyClientConfirmed(Guid clientUserId, string barberName, DateTime scheduledAt, string serviceName, CancellationToken ct = default) => Task.CompletedTask;
    public Task NotifyClientCancelled(Guid clientUserId, string barberName, DateTime scheduledAt, CancellationToken ct = default) => Task.CompletedTask;
    public Task NotifyBarberClientCancelled(Guid barberUserId, string clientName, DateTime scheduledAt, CancellationToken ct = default) => Task.CompletedTask;
    public Task NotifyClientReminder(Guid clientUserId, string barberName, string shopName, DateTime scheduledAt, string serviceName, CancellationToken ct = default) => Task.CompletedTask;
}
