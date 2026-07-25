namespace BarberShop.Application.DTOs;

public record OpenOperationalJourneyRequest(decimal OpeningCashAmount, string? OpeningNotes);

public record CloseOperationalJourneyRequest(decimal CountedCashAmount, string? ClosingNotes, string? ClosingJustification);

public record OperationalJourneyDto(
    Guid Id,
    Guid BarberProfileId,
    string Status,
    DateTime OpenedAt,
    Guid OpenedByUserId,
    decimal OpeningCashAmount,
    string? OpeningNotes);

public record ClosedOperationalJourneyDto(
    Guid Id,
    Guid BarberProfileId,
    string Status,
    DateTime OpenedAt,
    Guid OpenedByUserId,
    decimal OpeningCashAmount,
    DateTime ClosedAt,
    Guid ClosedByUserId,
    decimal ExpectedCashAmount,
    decimal CountedCashAmount,
    decimal CashDifference,
    string? ClosingNotes,
    string? ClosingJustification);

public record CreateOperationalCashMovementRequest(string Type, decimal Amount, string Description);

public record OperationalCashMovementDto(
    Guid Id,
    Guid OperationalJourneyId,
    string Type,
    decimal Amount,
    string Description,
    DateTime CreatedAt,
    Guid CreatedByUserId);

public record OperationalJourneySummaryDto(
    int TotalAppointments,
    int CompletedAppointments,
    int CancelledAppointments,
    int NoShowAppointments,
    int WalkInAppointments,
    decimal TotalRevenue,
    int ProfessionalsActive,
    int CustomersServed,
    decimal OpeningCashAmount,
    decimal TotalEntries,
    decimal TotalWithdrawals,
    decimal ExpectedCashAmount);
