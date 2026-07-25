using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;

namespace BarberShop.Application.OperationalJourneys;

public sealed class OperationalJourneyAccessResolver(
    IUserRepository userRepository,
    IBarberRepository barberRepository,
    IRepository<BarberStaffMembership> staffMembershipRepository) : IOperationalJourneyAccessResolver
{
    public async Task<Guid> ResolveBarberProfileIdAsync(Guid actingUserId, CancellationToken ct = default)
    {
        var user = await userRepository.GetByIdAsync(actingUserId, ct)
            ?? throw new OperationalJourneyForbiddenException();

        if (user.UserType == UserType.Barber)
        {
            var barber = await barberRepository.GetByUserIdAsync(actingUserId, ct);
            return barber?.Id ?? throw new OperationalJourneyForbiddenException();
        }

        if (user.UserType == UserType.Receptionist)
        {
            var membership = (await staffMembershipRepository.FindAsync(
                item => item.UserId == actingUserId && item.IsActive && item.Role == StaffRole.Receptionist,
                ct)).FirstOrDefault();
            if (membership != null)
                return membership.BarberProfileId;
        }

        throw new OperationalJourneyForbiddenException();
    }
}

public sealed class GetCurrentOperationalJourneyHandler(
    IOperationalJourneyAccessResolver accessResolver,
    IOperationalJourneyRepository journeyRepository) : IGetCurrentOperationalJourneyHandler
{
    public async Task<OperationalJourneyDto?> HandleAsync(GetCurrentOperationalJourneyQuery query, CancellationToken ct = default)
    {
        var barberProfileId = await accessResolver.ResolveBarberProfileIdAsync(query.ActingUserId, ct);
        var journey = await journeyRepository.GetActiveByBarberProfileIdAsync(barberProfileId, ct);
        return journey is null ? null : Map(journey);
    }

    internal static OperationalJourneyDto Map(OperationalJourney journey) => new(
        journey.Id,
        journey.BarberProfileId,
        journey.Status.ToString(),
        journey.OpenedAt,
        journey.OpenedByUserId,
        journey.OpeningCashAmount,
        journey.OpeningNotes);
}

public sealed class OpenOperationalJourneyHandler(
    IOperationalJourneyAccessResolver accessResolver,
    IOperationalJourneyRepository journeyRepository,
    IUnitOfWork unitOfWork) : IOpenOperationalJourneyHandler
{
    public async Task<OperationalJourneyDto> HandleAsync(OpenOperationalJourneyCommand command, CancellationToken ct = default)
    {
        OpenOperationalJourneyValidator.Validate(command);
        var barberProfileId = await accessResolver.ResolveBarberProfileIdAsync(command.ActingUserId, ct);

        await using var transaction = await unitOfWork.BeginTransactionAsync(ct);
        try
        {
            if (await journeyRepository.GetActiveByBarberProfileIdAsync(barberProfileId, ct) is not null)
                throw new OperationalJourneyAlreadyActiveException();

            var journey = OperationalJourney.Open(
                barberProfileId,
                command.ActingUserId,
                command.OpeningCashAmount,
                command.OpeningNotes);

            await journeyRepository.AddAsync(journey, ct);
            await journeyRepository.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);

            return GetCurrentOperationalJourneyHandler.Map(journey);
        }
        catch (OperationalJourneyAlreadyActiveException)
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
        catch (Exception exception) when (unitOfWork.GetSqlState(exception) == "23505" || unitOfWork.IsConcurrencyConflict(exception))
        {
            await transaction.RollbackAsync(ct);
            throw new OperationalJourneyAlreadyActiveException();
        }
        catch
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
    }
}
