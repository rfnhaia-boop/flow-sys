using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;

namespace BarberShop.Application.OperationalJourneys;

public sealed class CloseOperationalJourneyHandler(
    IOperationalJourneyAccessResolver accessResolver,
    IOperationalJourneyRepository journeyRepository,
    IBarberRepository barberRepository,
    IUserRepository userRepository,
    IUnitOfWork unitOfWork) : ICloseOperationalJourneyHandler
{
    public async Task<ClosedOperationalJourneyDto> HandleAsync(CloseOperationalJourneyCommand command, CancellationToken ct = default)
    {
        CloseOperationalJourneyValidator.Validate(command);
        var barberProfileId = await accessResolver.ResolveBarberProfileIdAsync(command.ActingUserId, ct);

        var actingUser = await userRepository.GetByIdAsync(command.ActingUserId, ct);
        if (actingUser?.UserType == UserType.Professional)
        {
            var barber = await barberRepository.GetByIdAsync(barberProfileId, ct);
            if (barber == null || !barber.AllowProfessionalsToOpenOperation)
                throw new OperationalJourneyForbiddenException();
        }

        await using var transaction = await unitOfWork.BeginTransactionAsync(ct);
        try
        {
            var journey = await journeyRepository.GetActiveByBarberProfileIdAsync(barberProfileId, ct);
            if (journey is null)
            {
                var mostRecent = await journeyRepository.GetMostRecentByBarberProfileIdAsync(barberProfileId, ct);
                if (mostRecent?.Status == OperationalJourneyStatus.Ended)
                    throw new OperationalJourneyAlreadyEndedException();
                throw new OperationalJourneyNotFoundException();
            }

            var movements = await journeyRepository.GetCashMovementsAsync(journey.Id, ct);
            var expected = decimal.Round(
                journey.OpeningCashAmount
                + movements.Where(movement => movement.Type == OperationalCashMovementType.Entry).Sum(movement => movement.Amount)
                - movements.Where(movement => movement.Type == OperationalCashMovementType.Withdrawal).Sum(movement => movement.Amount),
                2,
                MidpointRounding.AwayFromZero);
            var difference = decimal.Round(command.CountedCashAmount - expected, 2, MidpointRounding.AwayFromZero);

            if (difference != 0 && string.IsNullOrWhiteSpace(command.ClosingJustification))
                throw new CashDifferenceJustificationRequiredException();

            journey.Close(
                command.ActingUserId,
                expected,
                command.CountedCashAmount,
                command.ClosingNotes,
                command.ClosingJustification);
            journeyRepository.Update(journey);
            await journeyRepository.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);

            return Map(journey);
        }
        catch (OperationalJourneyAlreadyEndedException)
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
        catch (OperationalJourneyNotFoundException)
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
        catch (CashDifferenceJustificationRequiredException)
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

    private static ClosedOperationalJourneyDto Map(OperationalJourney journey) => new(
        journey.Id,
        journey.BarberProfileId,
        journey.Status.ToString(),
        journey.OpenedAt,
        journey.OpenedByUserId,
        journey.OpeningCashAmount,
        journey.ClosedAt!.Value,
        journey.ClosedByUserId!.Value,
        journey.ExpectedCashAmount!.Value,
        journey.CountedCashAmount!.Value,
        journey.CashDifference!.Value,
        journey.ClosingNotes,
        journey.ClosingJustification);
}
