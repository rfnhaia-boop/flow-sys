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
    string? LogoUrl,
    string? ProfilePhotoUrl,
    decimal AverageRating,
    int TotalReviews,
    bool IsVerified,
    bool AcceptsPix,
    bool AcceptsCard,
    bool AcceptsCash,
    string? PixKey,
    string? AccentColor,
    string? CatalogStyle,
    string? FidelixUrl,
    decimal MonthlyGoal,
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
    string? PixKey = null,
    string? AccentColor = null,
    string? CatalogStyle = null,
    double? Latitude = null,
    double? Longitude = null,
    string? FidelixUrl = null
);

public record SetBarberGoalDto(decimal Amount);

public record SetAllowProfessionalsToOpenOperationDto(bool Allow);

public record ServiceDto(Guid Id, string Name, string? Description, decimal Price, int DurationMinutes, string? ImageUrl, string Category);

public record CreateServiceDto(string Name, string? Description, decimal Price, int DurationMinutes, string Category);

public record UpdateServiceDto(string Name, string? Description, decimal Price, int DurationMinutes, string Category);

public record BarberPhotoDto(Guid Id, string Url, string? Description, bool IsPortfolio);

// Mantido só pro endpoint público legado (GET /barbers/{id}/availability, Entrega 2 congelada) —
// StartTime/EndTime aqui são um resumo (menor início / maior fim entre os períodos do dia), não
// mais colunas diretas. Não usar em código novo — usar AvailabilityDayDto.
public record AvailabilityDto(
    Guid Id,
    string DayOfWeek,
    string StartTime,
    string EndTime,
    int SlotIntervalMinutes,
    bool IsWorking
);

public record AvailabilityPeriodDto(string StartTime, string EndTime);

// Entrega 3, Bloco 1 — formato único usado tanto pela grade geral da barbearia quanto pela
// grade individual do profissional (GET). "Source": "General" (grade da barbearia em si),
// "Inherited" (profissional sem override, herdando a geral) ou "Custom" (profissional com
// override próprio nesse dia).
public record AvailabilityDayDto(
    string DayOfWeek,
    string Source,
    bool IsWorking,
    int SlotIntervalMinutes,
    List<AvailabilityPeriodDto> Periods
);

// Formato de escrita (PUT) — igual pra grade geral e individual, sem o campo Source.
public record SetAvailabilityDayDto(
    string DayOfWeek,
    bool IsWorking,
    int SlotIntervalMinutes,
    List<AvailabilityPeriodDto> Periods
);

// Entrega 3, Bloco 1.5/1.6 — folga (DateFrom == DateTo) e férias (DateTo > DateFrom) usam o
// mesmo formato. ProfessionalId nulo = fechamento da barbearia inteira nesse intervalo.
public record DayOffDto(Guid Id, Guid? ProfessionalId, DateTime DateFrom, DateTime DateTo, string? Reason);

public record CreateDayOffDto(DateTime DateFrom, DateTime? DateTo, string? Reason);

// Entrega 3, Bloco 1.7 — bloqueio de um intervalo específico do dia (não é um agendamento).
public record ScheduleBlockDto(Guid Id, Guid? ProfessionalId, DateTime StartAt, DateTime EndAt, string? Reason);

public record CreateScheduleBlockDto(DateTime StartAt, DateTime EndAt, string? Reason);

// Wizard obrigatório de configuração inicial — gate pra abrir operação (OpenOperationalJourneyHandler).
public record OnboardingStatusDto(bool Completed, bool IsSoloOperation);

public record CompleteOnboardingDto(bool IsSoloOperation);

public record TimeSlotDto(DateTime DateTime, bool IsAvailable);

public record DashboardDto(
    int TodayAppointments,
    int PendingAppointments,
    int TotalClientsThisMonth,
    decimal RevenueThisMonth,
    decimal AverageRating,
    List<AppointmentDto> TodaySchedule
);
