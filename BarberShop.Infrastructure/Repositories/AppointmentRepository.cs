using BarberShop.Domain.Common;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.Infrastructure.Repositories;

public class AppointmentRepository(AppDbContext db) : BaseRepository<Appointment>(db), IAppointmentRepository
{
    public async Task<IEnumerable<Appointment>> GetByBarberAsync(Guid barberProfileId, DateTime date, CancellationToken ct = default)
    {
        var dayStart = BrtDate.DayStartUtc(date);
        var dayEnd = BrtDate.DayEndUtc(date);
        return await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.Service)
            .Include(a => a.UpsellItems)
            .Include(a => a.Professional)
            .Where(a => a.BarberProfileId == barberProfileId &&
                        a.ScheduledAt >= dayStart && a.ScheduledAt < dayEnd &&
                        a.Status != AppointmentStatus.Cancelled)
            .OrderBy(a => a.ScheduledAt)
            .ToListAsync(ct);
    }

    public async Task<IEnumerable<Appointment>> GetByProfessionalAsync(Guid professionalId, DateTime date, CancellationToken ct = default)
    {
        var dayStart = BrtDate.DayStartUtc(date);
        var dayEnd = BrtDate.DayEndUtc(date);
        return await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.Service)
            .Include(a => a.UpsellItems)
            .Include(a => a.Professional)
            .Where(a => a.ProfessionalId == professionalId &&
                        a.ScheduledAt >= dayStart && a.ScheduledAt < dayEnd &&
                        a.Status != AppointmentStatus.Cancelled)
            .OrderBy(a => a.ScheduledAt)
            .ToListAsync(ct);
    }

    public async Task<IEnumerable<Appointment>> GetPendingByBarberAsync(Guid barberProfileId, CancellationToken ct = default)
        => await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.Service)
            .Include(a => a.UpsellItems)
            .Include(a => a.Professional)
            .Where(a => a.BarberProfileId == barberProfileId && a.Status == AppointmentStatus.Pending)
            .OrderBy(a => a.ScheduledAt)
            .ToListAsync(ct);

    public async Task<IEnumerable<Appointment>> GetByClientAsync(Guid clientProfileId, CancellationToken ct = default)
        => await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.BarberProfile).ThenInclude(b => b.User)
            .Include(a => a.Service)
            .Include(a => a.Review)
            .Include(a => a.UpsellItems)
            .Include(a => a.Professional)
            .Where(a => a.ClientProfileId == clientProfileId)
            .OrderByDescending(a => a.ScheduledAt)
            .ToListAsync(ct);

    public async Task<bool> HasScheduledConflictAsync(Guid barberProfileId, Guid? professionalId, DateTime start, DateTime end, Guid? excludeId = null, CancellationToken ct = default)
        // Só status que realmente ocupam agenda bloqueiam. Completed é histórico (o atendimento já
        // aconteceu, o profissional está livre de novo) — não deve impedir um agendamento novo, mesmo
        // que caia sobre o mesmo intervalo original. Cancelled e NoShow também nunca bloquearam.
        //
        // Limitação conhecida: compara contra ScheduledAt/EndsAt (a janela ORIGINAL). Um atendimento
        // que começou atrasado e já saiu dessa janela não é pego aqui — por isso HasActiveAttendanceAsync
        // existe como checagem complementar pra operações de "agora" (achado na simulação de dia
        // cheio: um walk-in podia ser criado pro mesmo profissional que já estava InProgress atrasado).
        => await Db.Appointments.AnyAsync(a =>
            a.BarberProfileId == barberProfileId &&
            a.ProfessionalId == professionalId &&
            (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed || a.Status == AppointmentStatus.InProgress) &&
            (excludeId == null || a.Id != excludeId) &&
            a.ScheduledAt < end && a.EndsAt > start, ct);

    public async Task<bool> HasActiveAttendanceAsync(Guid barberProfileId, Guid professionalId, Guid? excludeId = null, CancellationToken ct = default)
        // Bloqueio absoluto por status, sem nenhuma matemática de horário: um profissional com
        // QUALQUER agendamento InProgress está ocupado agora, ponto — não importa se a hora
        // originalmente marcada já passou.
        => await Db.Appointments.AnyAsync(a =>
            a.BarberProfileId == barberProfileId &&
            a.ProfessionalId == professionalId &&
            a.Status == AppointmentStatus.InProgress &&
            (excludeId == null || a.Id != excludeId), ct);

    public async Task<IEnumerable<Appointment>> GetPendingRemindersAsync(CancellationToken ct = default)
    {
        var tomorrowBrt = BrtDate.ToBrtCalendarDate(DateTime.UtcNow).AddDays(1);
        var tomorrowStart = BrtDate.DayStartUtc(tomorrowBrt);
        var tomorrowEnd = tomorrowStart.AddDays(1);
        return await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.BarberProfile)
            .Where(a => a.ScheduledAt >= tomorrowStart && a.ScheduledAt < tomorrowEnd &&
                        a.Status == AppointmentStatus.Confirmed &&
                        !a.ReminderSent)
            .ToListAsync(ct);
    }

    public async Task<IEnumerable<Appointment>> GetForOperationalSummaryAsync(Guid barberProfileId, DateTime openedAt, DateTime until, CancellationToken ct = default)
        => await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.Service)
            .Include(a => a.Professional)
            .Where(a => a.BarberProfileId == barberProfileId &&
                ((a.ScheduledAt >= openedAt && a.ScheduledAt <= until) ||
                 (a.CompletedAt != null && a.CompletedAt >= openedAt && a.CompletedAt <= until) ||
                 a.Status == AppointmentStatus.InProgress))
            .ToListAsync(ct);

    public async Task<IEnumerable<Appointment>> GetDistinctClientsAsync(Guid barberProfileId, Guid? professionalId, CancellationToken ct = default)
        => await Db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Where(a => a.BarberProfileId == barberProfileId &&
                        (professionalId == null || a.ProfessionalId == professionalId) &&
                        a.Status != AppointmentStatus.Cancelled &&
                        a.ClientProfile != null)
            .OrderByDescending(a => a.ScheduledAt)
            .ToListAsync(ct);
}
