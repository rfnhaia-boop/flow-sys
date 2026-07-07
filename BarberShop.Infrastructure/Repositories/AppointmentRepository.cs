using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.Infrastructure.Repositories;

public class AppointmentRepository(AppDbContext db) : BaseRepository<Appointment>(db), IAppointmentRepository
{
    public async Task<IEnumerable<Appointment>> GetByBarberAsync(Guid barberProfileId, DateTime date, CancellationToken ct = default)
        => await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.Service)
            .Where(a => a.BarberProfileId == barberProfileId &&
                        a.ScheduledAt.Date == date.Date &&
                        a.Status != AppointmentStatus.Cancelled)
            .OrderBy(a => a.ScheduledAt)
            .ToListAsync(ct);

    public async Task<IEnumerable<Appointment>> GetByClientAsync(Guid clientProfileId, CancellationToken ct = default)
        => await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.BarberProfile).ThenInclude(b => b.User)
            .Include(a => a.Service)
            .Include(a => a.Review)
            .Where(a => a.ClientProfileId == clientProfileId)
            .OrderByDescending(a => a.ScheduledAt)
            .ToListAsync(ct);

    public async Task<bool> HasConflictAsync(Guid barberProfileId, DateTime start, DateTime end, Guid? excludeId = null, CancellationToken ct = default)
        => await Db.Appointments.AnyAsync(a =>
            a.BarberProfileId == barberProfileId &&
            a.Status != AppointmentStatus.Cancelled &&
            (excludeId == null || a.Id != excludeId) &&
            a.ScheduledAt < end && a.EndsAt > start, ct);

    public async Task<IEnumerable<Appointment>> GetPendingRemindersAsync(CancellationToken ct = default)
    {
        var tomorrow = DateTime.UtcNow.Date.AddDays(1);
        return await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.BarberProfile)
            .Where(a => a.ScheduledAt.Date == tomorrow &&
                        a.Status == AppointmentStatus.Confirmed &&
                        !a.ReminderSent)
            .ToListAsync(ct);
    }
}
