using BarberShop.Application.Interfaces;
using Microsoft.Extensions.Logging;

namespace BarberShop.Infrastructure.Services;

// Implementação provisória: não há provedor de email real (SMTP/SendGrid/etc.) configurado
// neste projeto ainda. Esta classe apenas registra no log o que seria enviado, para que o
// fluxo de "esqueci minha senha" funcione ponta a ponta em desenvolvimento sem depender de
// credenciais externas. Para produção, escrever uma nova classe (ex.: SendGridEmailService)
// implementando IEmailService e trocar o registro de DI em Program.cs — nada mais precisa mudar.
public class LoggingEmailService(ILogger<LoggingEmailService> logger) : IEmailService
{
    public Task SendPasswordResetEmailAsync(string email, string resetLink, CancellationToken ct = default)
    {
        logger.LogWarning(
            "[LoggingEmailService] Nenhum provedor de email real configurado. " +
            "Enviaria email de redefinição de senha para {Email} com o link: {ResetLink}",
            email, resetLink);
        return Task.CompletedTask;
    }
}
