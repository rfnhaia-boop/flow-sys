using BarberShop.Application.DTOs;
using BarberShop.Domain.Entities;

namespace BarberShop.Application.Interfaces;

public interface IAuthService
{
    Task<AuthResponseDto> RegisterClientAsync(RegisterClientDto dto, CancellationToken ct = default);
    Task<AuthResponseDto> RegisterBarberAsync(RegisterBarberDto dto, CancellationToken ct = default);
    Task<AuthResponseDto> LoginAsync(LoginDto dto, CancellationToken ct = default);
    Task<AuthResponseDto> RefreshTokenAsync(string refreshToken, CancellationToken ct = default);
    Task LogoutAsync(Guid userId, CancellationToken ct = default);
    Task<AuthResponseDto> GoogleLoginAsync(string credential, CancellationToken ct = default);
    string GenerateAccessToken(User user);
    string HashPassword(string password);
    bool VerifyPassword(string password, string hash);
    Task ForgotPasswordAsync(string email, CancellationToken ct = default);
    Task ResetPasswordAsync(string token, string newPassword, CancellationToken ct = default);
}

public interface ITokenService
{
    string GenerateAccessToken(User user);
    string GenerateRefreshToken();
    Guid? GetUserIdFromToken(string token);
}

public interface IAppointmentService
{
    Task<AppointmentDto> CreateAsync(Guid clientUserId, CreateAppointmentDto dto, CancellationToken ct = default);
    Task<AppointmentDto> CreateWalkInAsync(Guid barberUserId, CreateWalkInAppointmentDto dto, CancellationToken ct = default);
    Task<AppointmentDto> CreateScheduledForClientAsync(Guid barberUserId, CreateScheduledAppointmentDto dto, CancellationToken ct = default);
    Task<AppointmentDto> SellProductAsync(Guid appointmentId, Guid barberUserId, Guid productId, CancellationToken ct = default);
    Task<AppointmentDto> AssignProfessionalAsync(Guid appointmentId, Guid barberUserId, Guid? professionalId, CancellationToken ct = default);
    Task<AppointmentDto> RemoveSaleItemAsync(Guid appointmentId, Guid barberUserId, Guid itemId, CancellationToken ct = default);
    Task<AppointmentDto> ConfirmAsync(Guid appointmentId, Guid barberUserId, CancellationToken ct = default);
    Task<AppointmentDto> StartAsync(Guid appointmentId, Guid barberUserId, CancellationToken ct = default);
    Task<AppointmentDto> CompleteAsync(Guid appointmentId, Guid barberUserId, CancellationToken ct = default);
    Task CancelAsync(Guid appointmentId, Guid userId, string? reason, CancellationToken ct = default);
    Task<AppointmentDto> RescheduleAsync(Guid appointmentId, Guid userId, DateTime newDateTime, CancellationToken ct = default);
    Task<IEnumerable<TimeSlotDto>> GetAvailableSlotsAsync(Guid barberProfileId, Guid serviceId, DateTime date, Guid? professionalId = null, CancellationToken ct = default);
    Task<IEnumerable<AppointmentDto>> GetClientAppointmentsAsync(Guid clientUserId, CancellationToken ct = default);
    Task<IEnumerable<AppointmentDto>> GetBarberAppointmentsAsync(Guid barberUserId, DateTime date, CancellationToken ct = default);
    Task<IEnumerable<AppointmentDto>> GetPendingAppointmentsAsync(Guid barberUserId, CancellationToken ct = default);
    Task<AppointmentDto> MarkPaidAsync(Guid appointmentId, Guid clientUserId, CancellationToken ct = default);
    Task<IEnumerable<AppointmentDto>> GetProfessionalAppointmentsAsync(Guid professionalUserId, DateTime date, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalConfirmAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalStartAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalCompleteAsync(Guid appointmentId, Guid professionalUserId, Domain.Enums.PaymentReceivedBy paymentReceivedBy, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalSellProductAsync(Guid appointmentId, Guid professionalUserId, Guid productId, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalSellServiceAsync(Guid appointmentId, Guid professionalUserId, Guid serviceId, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalRemoveSaleItemAsync(Guid appointmentId, Guid professionalUserId, Guid itemId, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalCreateWalkInAsync(Guid professionalUserId, CreateWalkInAppointmentDto dto, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalCreateScheduledAsync(Guid professionalUserId, CreateScheduledAppointmentDto dto, CancellationToken ct = default);

    // Entrega 3, Bloco 2.9/2.10/2.11/2.12 — operação do dia.
    Task<AppointmentDto> CheckInAsync(Guid appointmentId, Guid barberUserId, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalCheckInAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default);
    Task<AppointmentDto> MarkCalledAsync(Guid appointmentId, Guid barberUserId, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalMarkCalledAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default);
    Task<AppointmentDto> MarkNoShowAsync(Guid appointmentId, Guid barberUserId, CancellationToken ct = default);
    Task<AppointmentDto> ProfessionalMarkNoShowAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default);
    Task<IEnumerable<AppointmentDto>> GetQueueAsync(Guid barberUserId, DateTime date, CancellationToken ct = default);

    // Bloco "seletor de cliente existente" no walk-in/agendamento pelo balcão — lista clientes já
    // atendidos por essa barbearia (dono/recepção) ou por esse profissional (contexto Professional).
    Task<IEnumerable<BookingClientDto>> GetBookingClientsAsync(Guid actingUserId, CancellationToken ct = default);
    Task<IEnumerable<BookingClientDto>> GetProfessionalBookingClientsAsync(Guid professionalUserId, CancellationToken ct = default);
}

public interface IWhatsAppService
{
    Task SendConfirmationAsync(string phone, string clientName, string barberName, DateTime scheduledAt, string serviceName);
    Task SendReminderAsync(string phone, string clientName, string barberName, DateTime scheduledAt);
    Task SendCancellationAsync(string phone, string clientName, DateTime scheduledAt);
    string GetWhatsAppLink(string phone, string message);
}

// Serviço de envio de email. A implementação padrão (LoggingEmailService) apenas registra
// a mensagem no log — não há provedor de email real configurado ainda. Trocar por um provedor
// real (SendGrid, SMTP, etc.) é escrever uma nova classe e mudar o registro de DI em Program.cs.
public interface IEmailService
{
    Task SendPasswordResetEmailAsync(string email, string resetLink, CancellationToken ct = default);
}

public interface IFileStorageService
{
    Task<string> UploadAsync(Stream fileStream, string fileName, string folder, CancellationToken ct = default);
    Task DeleteAsync(string fileUrl, CancellationToken ct = default);
}

public interface ICurrentUserService
{
    Guid UserId { get; }
    string UserType { get; }
    bool IsAuthenticated { get; }
}
