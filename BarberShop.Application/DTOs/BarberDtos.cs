namespace BarberShop.Application.DTOs;

public record BarberProfileDto(
    Guid Id,
    Guid UserId,
    string ShopName,
    string BarberName,
    string WhatsApp,
    string? Description,
    string? Specialties,
    string? Address,
    string? City,
    string? Neighborhood,
    string? State,
    double? Latitude,
    double? Longitude,
    string? BannerUrl,
    string? ProfilePhotoUrl,
    decimal AverageRating,
    int TotalReviews,
    bool IsVerified,
    bool AcceptsPix,
    bool AcceptsCard,
    bool AcceptsCash,
    string? PixKey,
    List<ServiceDto> Services,
    List<BarberPhotoDto> Photos
);

public record BarberSummaryDto(
    Guid Id,
    string ShopName,
    string BarberName,
    string? City,
    string? Neighborhood,
    string? BannerUrl,
    string? ProfilePhotoUrl,
    decimal AverageRating,
    int TotalReviews,
    decimal? MinPrice,
    string? Specialties,
    double? Distance
);

public record UpdateBarberProfileDto(
    string ShopName,
    string BarberName,
    string WhatsApp,
    string? Description,
    string? Specialties,
    string? Address,
    string? City,
    string? Neighborhood,
    string? State,
    bool AcceptsPix = true,
    bool AcceptsCard = true,
    bool AcceptsCash = true,
    string? PixKey = null
);

public record ServiceDto(Guid Id, string Name, string? Description, decimal Price, int DurationMinutes, string? ImageUrl);

public record CreateServiceDto(string Name, string? Description, decimal Price, int DurationMinutes);

public record UpdateServiceDto(string Name, string? Description, decimal Price, int DurationMinutes);

public record BarberPhotoDto(Guid Id, string Url, string? Description, bool IsPortfolio);

public record AvailabilityDto(
    Guid Id,
    string DayOfWeek,
    string StartTime,
    string EndTime,
    int SlotIntervalMinutes,
    bool IsWorking
);

public record SetAvailabilityDto(
    string DayOfWeek,
    string StartTime,
    string EndTime,
    int SlotIntervalMinutes,
    bool IsWorking
);

public record TimeSlotDto(DateTime DateTime, bool IsAvailable);

public record DashboardDto(
    int TodayAppointments,
    int PendingAppointments,
    int TotalClientsThisMonth,
    decimal RevenueThisMonth,
    decimal AverageRating,
    List<AppointmentDto> TodaySchedule
);
