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
}
