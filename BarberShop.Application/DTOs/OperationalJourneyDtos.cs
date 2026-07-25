namespace BarberShop.Application.DTOs;

public record OpenOperationalJourneyRequest(decimal OpeningCashAmount, string? OpeningNotes);

public record OperationalJourneyDto(
    Guid Id,
    Guid BarberProfileId,
    string Status,
    DateTime OpenedAt,
    Guid OpenedByUserId,
    decimal OpeningCashAmount,
    string? OpeningNotes);
