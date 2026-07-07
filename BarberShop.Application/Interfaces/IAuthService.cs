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
    string GenerateAccessToken(User user);
    string HashPassword(string password);
    bool VerifyPassword(string password, string hash);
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
    Task<AppointmentDto> ConfirmAsync(Guid appointmentId, Guid barberUserId, CancellationToken ct = default);
    Task CancelAsync(Guid appointmentId, Guid userId, string? reason, CancellationToken ct = default);
    Task<AppointmentDto> RescheduleAsync(Guid appointmentId, Guid userId, DateTime newDateTime, CancellationToken ct = default);
    Task<IEnumerable<TimeSlotDto>> GetAvailableSlotsAsync(Guid barberProfileId, Guid serviceId, DateTime date, CancellationToken ct = default);
    Task<IEnumerable<AppointmentDto>> GetClientAppointmentsAsync(Guid clientUserId, CancellationToken ct = default);
    Task<IEnumerable<AppointmentDto>> GetBarberAppointmentsAsync(Guid barberUserId, DateTime date, CancellationToken ct = default);
    Task<AppointmentDto> MarkPaidAsync(Guid appointmentId, Guid clientUserId, CancellationToken ct = default);
}

public interface IWhatsAppService
{
    Task SendConfirmationAsync(string phone, string clientName, string barberName, DateTime scheduledAt, string serviceName);
    Task SendReminderAsync(string phone, string clientName, string barberName, DateTime scheduledAt);
    Task SendCancellationAsync(string phone, string clientName, DateTime scheduledAt);
    string GetWhatsAppLink(string phone, string message);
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
