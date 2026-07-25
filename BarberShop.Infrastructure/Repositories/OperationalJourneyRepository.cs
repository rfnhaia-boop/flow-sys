using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.Infrastructure.Repositories;

public class OperationalJourneyRepository(AppDbContext db) : BaseRepository<OperationalJourney>(db), IOperationalJourneyRepository
{
    public async Task<OperationalJourney?> GetActiveByBarberProfileIdAsync(Guid barberProfileId, CancellationToken ct = default)
        => await Set
            .Include(journey => journey.CashMovements)
            .SingleOrDefaultAsync(
                journey => journey.BarberProfileId == barberProfileId && journey.Status == OperationalJourneyStatus.Active,
                ct);

    public async Task<OperationalJourney?> GetMostRecentByBarberProfileIdAsync(Guid barberProfileId, CancellationToken ct = default)
        => await Set
            .Where(journey => journey.BarberProfileId == barberProfileId)
            .OrderByDescending(journey => journey.OpenedAt)
            .FirstOrDefaultAsync(ct);

    public async Task<IEnumerable<OperationalCashMovement>> GetCashMovementsAsync(Guid operationalJourneyId, CancellationToken ct = default)
        => await Db.OperationalCashMovements
            .Where(movement => movement.OperationalJourneyId == operationalJourneyId)
            .OrderBy(movement => movement.CreatedAt)
            .ThenBy(movement => movement.Id)
            .ToListAsync(ct);
}
