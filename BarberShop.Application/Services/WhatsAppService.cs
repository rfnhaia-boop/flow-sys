using BarberShop.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using System.Net.Http.Json;

namespace BarberShop.Application.Services;

public class WhatsAppService(IConfiguration config, HttpClient httpClient) : IWhatsAppService
{
    private readonly string _apiUrl = config["WhatsApp:ApiUrl"] ?? "";
    private readonly string _apiToken = config["WhatsApp:Token"] ?? "";

    public async Task SendConfirmationAsync(string phone, string clientName, string barberName, DateTime scheduledAt, string serviceName)
    {
        var message = $"Olá {clientName}! ✅ Seu agendamento foi confirmado!\n\n" +
                      $"💈 Barbeiro: {barberName}\n" +
                      $"✂️ Serviço: {serviceName}\n" +
                      $"📅 Data: {scheduledAt:dd/MM/yyyy 'às' HH:mm}\n\n" +
                      $"Até logo!";
        await SendMessageAsync(phone, message);
    }

    public async Task SendReminderAsync(string phone, string clientName, string barberName, DateTime scheduledAt)
    {
        var message = $"Olá {clientName}! ⏰ Lembrete do seu agendamento amanhã!\n\n" +
                      $"💈 Barbeiro: {barberName}\n" +
                      $"📅 {scheduledAt:dd/MM/yyyy 'às' HH:mm}\n\n" +
                      $"Te esperamos! 💈";
        await SendMessageAsync(phone, message);
    }

    public async Task SendCancellationAsync(string phone, string clientName, DateTime scheduledAt)
    {
        var message = $"Olá {clientName}! ❌ Seu agendamento para {scheduledAt:dd/MM 'às' HH:mm} foi cancelado.\n\n" +
                      $"Agende novamente quando quiser!";
        await SendMessageAsync(phone, message);
    }

    public string GetWhatsAppLink(string phone, string message)
    {
        var cleanPhone = new string(phone.Where(char.IsDigit).ToArray());
        if (!cleanPhone.StartsWith("55")) cleanPhone = "55" + cleanPhone;
        var encodedMessage = Uri.EscapeDataString(message);
        return $"https://wa.me/{cleanPhone}?text={encodedMessage}";
    }

    private async Task SendMessageAsync(string phone, string message)
    {
        if (string.IsNullOrEmpty(_apiUrl)) return;

        try
        {
            var cleanPhone = new string(phone.Where(char.IsDigit).ToArray());
            if (!cleanPhone.StartsWith("55")) cleanPhone = "55" + cleanPhone;

            var payload = new { phone = cleanPhone, message };
            httpClient.DefaultRequestHeaders.Clear();
            httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_apiToken}");
            await httpClient.PostAsJsonAsync(_apiUrl, payload);
        }
        catch
        {
            // Log error - don't throw, WhatsApp is non-critical
        }
    }
}
