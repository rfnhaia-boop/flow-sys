namespace BarberShop.Application.DTOs;

public record ProfessionalDto(
    Guid Id,
    string Name,
    string? Phone,
    string? PhotoUrl,
    decimal ProductCommissionPercent,
    decimal ServiceCommissionPercent,
    decimal MonthlyGoal
);
