using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;

namespace BarberShop.Application.Services;

// Entrega 3, Bloco 1 — regras de escrita/leitura de disponibilidade (geral da barbearia e
// individual do profissional), compartilhadas pelos dois endpoints pra não duplicar validação.
// Não mexe em HasScheduledConflictAsync/AutoAssignProfessionalAsync/cálculo de slots — isso continua
// inteiramente em AppointmentService, intocado.
public class AvailabilityService(
    IBarberRepository barberRepo,
    IRepository<Professional> professionalRepo,
    IRepository<Availability> availabilityRepo,
    IRepository<AvailabilityPeriod> periodRepo,
    IUnitOfWork unitOfWork) : IAvailabilityService
{
    private static readonly DayOfWeekEnum[] AllDays = Enum.GetValues<DayOfWeekEnum>();

    public async Task<List<AvailabilityDayDto>> GetGeneralAsync(Guid barberProfileId, CancellationToken ct = default)
    {
        var rows = (await availabilityRepo.FindAsync(a => a.BarberProfileId == barberProfileId && a.ProfessionalId == null, ct)).ToList();
        return BuildWeek(AllDays, day =>
        {
            var row = rows.FirstOrDefault(a => a.DayOfWeek == day);
            return row == null ? Closed(day, "General") : ToDto(row, "General");
        });
    }

    public async Task SetGeneralAsync(Guid barberProfileId, List<SetAvailabilityDayDto> days, CancellationToken ct = default)
    {
        var barber = await barberRepo.GetByIdAsync(barberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        ValidateDays(days);

        await using var transaction = await unitOfWork.BeginTransactionAsync(ct);
        try
        {
            var existing = await availabilityRepo.FindAsync(a => a.BarberProfileId == barber.Id && a.ProfessionalId == null, ct);
            foreach (var row in existing) availabilityRepo.Remove(row);
            await availabilityRepo.SaveChangesAsync(ct);

            foreach (var day in days)
            {
                if (!Enum.TryParse<DayOfWeekEnum>(day.DayOfWeek, out var dayOfWeek)) continue;
                await CreateDayAsync(barber.Id, null, dayOfWeek, day, ct);
            }

            await transaction.CommitAsync(ct);
        }
        catch
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
    }

    public async Task<List<AvailabilityDayDto>> GetProfessionalAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct = default)
    {
        var professional = await professionalRepo.GetByIdAsync(professionalId, ct);
        if (professional == null || professional.BarberProfileId != barberProfileId)
            throw new KeyNotFoundException("Profissional não encontrado.");

        var generalRows = (await availabilityRepo.FindAsync(a => a.BarberProfileId == barberProfileId && a.ProfessionalId == null, ct)).ToList();
        var customRows = (await availabilityRepo.FindAsync(a => a.BarberProfileId == barberProfileId && a.ProfessionalId == professionalId, ct)).ToList();

        return BuildWeek(AllDays, day =>
        {
            var custom = customRows.FirstOrDefault(a => a.DayOfWeek == day);
            if (custom != null) return ToDto(custom, "Custom");

            var general = generalRows.FirstOrDefault(a => a.DayOfWeek == day);
            return general == null ? Closed(day, "Inherited") : ToDto(general, "Inherited");
        });
    }

    public async Task SetProfessionalAsync(Guid barberProfileId, Guid professionalId, List<SetAvailabilityDayDto> days, CancellationToken ct = default)
    {
        var professional = await professionalRepo.GetByIdAsync(professionalId, ct);
        if (professional == null || professional.BarberProfileId != barberProfileId)
            throw new KeyNotFoundException("Profissional não encontrado.");

        ValidateDays(days);

        await using var transaction = await unitOfWork.BeginTransactionAsync(ct);
        try
        {
            // Apaga TODOS os overrides existentes do profissional primeiro — dias omitidos na
            // lista enviada simplesmente não são recriados, então voltam a herdar a grade geral.
            var existing = await availabilityRepo.FindAsync(a => a.BarberProfileId == barberProfileId && a.ProfessionalId == professionalId, ct);
            foreach (var row in existing) availabilityRepo.Remove(row);
            await availabilityRepo.SaveChangesAsync(ct);

            foreach (var day in days)
            {
                if (!Enum.TryParse<DayOfWeekEnum>(day.DayOfWeek, out var dayOfWeek)) continue;
                await CreateDayAsync(barberProfileId, professionalId, dayOfWeek, day, ct);
            }

            await transaction.CommitAsync(ct);
        }
        catch
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
    }

    public async Task DeleteProfessionalOverridesAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct = default)
    {
        var professional = await professionalRepo.GetByIdAsync(professionalId, ct);
        if (professional == null || professional.BarberProfileId != barberProfileId)
            throw new KeyNotFoundException("Profissional não encontrado.");

        var existing = await availabilityRepo.FindAsync(a => a.BarberProfileId == barberProfileId && a.ProfessionalId == professionalId, ct);
        foreach (var row in existing) availabilityRepo.Remove(row); // cascade remove os Periods junto (FK no banco)
        await availabilityRepo.SaveChangesAsync(ct);
    }

    private async Task CreateDayAsync(Guid barberProfileId, Guid? professionalId, DayOfWeekEnum dayOfWeek, SetAvailabilityDayDto day, CancellationToken ct)
    {
        var availability = Availability.Create(barberProfileId, dayOfWeek, day.IsWorking, day.SlotIntervalMinutes, professionalId);
        await availabilityRepo.AddAsync(availability, ct);
        await availabilityRepo.SaveChangesAsync(ct); // precisa do Id gerado antes de criar os períodos filhos

        if (!day.IsWorking) return;

        foreach (var period in day.Periods)
        {
            var p = AvailabilityPeriod.Create(availability.Id, TimeSpan.Parse(period.StartTime), TimeSpan.Parse(period.EndTime));
            await periodRepo.AddAsync(p, ct);
        }
        await periodRepo.SaveChangesAsync(ct);
    }

    private static List<AvailabilityDayDto> BuildWeek(IEnumerable<DayOfWeekEnum> days, Func<DayOfWeekEnum, AvailabilityDayDto> resolve)
        => days.Select(resolve).ToList();

    private static AvailabilityDayDto Closed(DayOfWeekEnum day, string source) =>
        new(day.ToString(), source, false, 30, []);

    private static AvailabilityDayDto ToDto(Availability a, string source) => new(
        a.DayOfWeek.ToString(), source, a.IsWorking, a.SlotIntervalMinutes,
        a.Periods.OrderBy(p => p.StartTime)
            .Select(p => new AvailabilityPeriodDto(p.StartTime.ToString(@"hh\:mm"), p.EndTime.ToString(@"hh\:mm")))
            .ToList());

    // Regras do Bloco 1.3: início < fim por período, sem sobreposição, sem duplicata, pelo menos
    // um período se IsWorking, nenhum período se fechado, intervalo de slot positivo.
    private static void ValidateDays(List<SetAvailabilityDayDto> days)
    {
        foreach (var day in days)
        {
            if (day.SlotIntervalMinutes <= 0)
                throw new InvalidOperationException($"{day.DayOfWeek}: o intervalo de slot precisa ser maior que zero.");

            if (!day.IsWorking)
            {
                if (day.Periods.Count > 0)
                    throw new InvalidOperationException($"{day.DayOfWeek}: um dia fechado não pode ter períodos.");
                continue;
            }

            if (day.Periods.Count == 0)
                throw new InvalidOperationException($"{day.DayOfWeek}: um dia aberto precisa de pelo menos um período.");

            var parsed = day.Periods
                .Select(p => (Start: TimeSpan.Parse(p.StartTime), End: TimeSpan.Parse(p.EndTime)))
                .OrderBy(p => p.Start)
                .ToList();

            for (var i = 0; i < parsed.Count; i++)
            {
                if (parsed[i].Start >= parsed[i].End)
                    throw new InvalidOperationException($"{day.DayOfWeek}: período com horário inicial igual ou depois do final.");

                if (i > 0 && parsed[i].Start < parsed[i - 1].End)
                    throw new InvalidOperationException($"{day.DayOfWeek}: períodos não podem se sobrepor nem duplicar.");
            }
        }
    }
}
