using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;

namespace BarberShop.Application.OperationalJourneys;

public sealed class OperationalCashMovementHandler(
    IOperationalJourneyAccessResolver accessResolver,
    IOperationalJourneyRepository journeyRepository,
    IRepository<OperationalCashMovement> movementRepository,
    IUnitOfWork unitOfWork) : IOperationalCashMovementHandler
{
    public async Task<IReadOnlyList<OperationalCashMovementDto>> GetCurrentAsync(GetOperationalCashMovementsQuery query, CancellationToken ct = default)
    {
        var journey = await GetActiveJourneyAsync(query.ActingUserId, ct);
        var movements = await journeyRepository.GetCashMovementsAsync(journey.Id, ct);
        return movements.Select(Map).ToList();
    }

    public async Task<OperationalCashMovementDto> CreateAsync(CreateOperationalCashMovementCommand command, CancellationToken ct = default)
    {
        var type = CreateOperationalCashMovementValidator.Validate(command);
        await using var transaction = await unitOfWork.BeginTransactionAsync(ct);
        try
        {
            var journey = await GetActiveJourneyAsync(command.ActingUserId, ct);
            var movement = OperationalCashMovement.Create(journey.Id, type, command.Amount, command.Description, command.ActingUserId);

            await movementRepository.AddAsync(movement, ct);
            await movementRepository.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return Map(movement);
        }
        catch (OperationalJourneyNotFoundException)
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
        catch (Exception exception) when (unitOfWork.IsConcurrencyConflict(exception) || unitOfWork.GetSqlState(exception) == "23505")
        {
            await transaction.RollbackAsync(ct);
            throw new OperationalJourneyConcurrencyException();
        }
        catch
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
    }

    private async Task<OperationalJourney> GetActiveJourneyAsync(Guid actingUserId, CancellationToken ct)
    {
        var barberProfileId = await accessResolver.ResolveBarberProfileIdAsync(actingUserId, ct);
        return await journeyRepository.GetActiveByBarberProfileIdAsync(barberProfileId, ct)
            ?? throw new OperationalJourneyNotFoundException();
    }

    private static OperationalCashMovementDto Map(OperationalCashMovement movement) => new(
        movement.Id,
        movement.OperationalJourneyId,
        movement.Type.ToString().ToUpperInvariant(),
        movement.Amount,
        movement.Description,
        movement.CreatedAt,
        movement.CreatedByUserId);
}

public sealed class OperationalJourneySummaryService(
    IOperationalJourneyAccessResolver accessResolver,
    IOperationalJourneyRepository journeyRepository,
    IAppointmentRepository appointmentRepository) : IOperationalJourneySummaryService
{
    public async Task<OperationalJourneySummaryDto> GetCurrentAsync(GetOperationalJourneySummaryQuery query, CancellationToken ct = default)
    {
        var barberProfileId = await accessResolver.ResolveBarberProfileIdAsync(query.ActingUserId, ct);
        var journey = await journeyRepository.GetActiveByBarberProfileIdAsync(barberProfileId, ct)
            ?? throw new OperationalJourneyNotFoundException();
        var now = DateTime.UtcNow;
        var appointments = (await appointmentRepository.GetForOperationalSummaryAsync(barberProfileId, journey.OpenedAt, now, ct)).ToList();
        var scheduledInWindow = appointments.Where(a => a.ScheduledAt >= journey.OpenedAt && a.ScheduledAt <= now).ToList();
        var completedInWindow = appointments.Where(a => a.Status == AppointmentStatus.Completed && a.CompletedAt >= journey.OpenedAt && a.CompletedAt <= now).ToList();
        var movements = await journeyRepository.GetCashMovementsAsync(journey.Id, ct);
        var totalEntries = movements.Where(m => m.Type == OperationalCashMovementType.Entry).Sum(m => m.Amount);
        var totalWithdrawals = movements.Where(m => m.Type == OperationalCashMovementType.Withdrawal).Sum(m => m.Amount);

        return new OperationalJourneySummaryDto(
            TotalAppointments: scheduledInWindow.Count,
            CompletedAppointments: completedInWindow.Count,
            CancelledAppointments: scheduledInWindow.Count(a => a.Status == AppointmentStatus.Cancelled),
            NoShowAppointments: scheduledInWindow.Count(a => a.Status == AppointmentStatus.NoShow),
            WalkInAppointments: scheduledInWindow.Count(IsWalkIn),
            TotalRevenue: completedInWindow.Sum(RevenueOf),
            ProfessionalsActive: appointments.Where(a => a.Status == AppointmentStatus.InProgress && a.ProfessionalId != null).Select(a => a.ProfessionalId).Distinct().Count(),
            CustomersServed: completedInWindow.Select(a => a.ClientProfileId).Distinct().Count(),
            OpeningCashAmount: journey.OpeningCashAmount,
            TotalEntries: totalEntries,
            TotalWithdrawals: totalWithdrawals,
            ExpectedCashAmount: journey.OpeningCashAmount + totalEntries - totalWithdrawals);
    }

    private static decimal RevenueOf(Appointment appointment)
    {
        var subtotal = appointment.Service?.Price ?? 0m;
        return decimal.Round(subtotal + appointment.UpsellsTotal - appointment.DiscountAmount, 2, MidpointRounding.AwayFromZero);
    }

    private static bool IsWalkIn(Appointment appointment)
        => appointment.ClientProfile?.User?.Email.StartsWith("walkin-", StringComparison.OrdinalIgnoreCase) == true
           && appointment.ClientProfile.User.Email.EndsWith("@flow.local", StringComparison.OrdinalIgnoreCase);
}
