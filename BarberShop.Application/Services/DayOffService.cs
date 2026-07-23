using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;

namespace BarberShop.Application.Services;

// Entrega 3, Bloco 1.5/1.6 — folga de um dia e férias por intervalo usam a mesma entidade DayOff
// (DateFrom == DateTo é folga; DateTo > DateFrom é férias). A checagem de "esse dia está de folga"
// continua inteiramente em AppointmentService.IsOnDayOffAsync, intocada aqui.
public class DayOffService(
    IRepository<Professional> professionalRepo,
    IRepository<DayOff> dayOffRepo) : IDayOffService
{
    public async Task<List<DayOffDto>> GetGeneralAsync(Guid barberProfileId, CancellationToken ct = default)
    {
        var rows = await dayOffRepo.FindAsync(d => d.BarberProfileId == barberProfileId && d.ProfessionalId == null, ct);
        return rows.OrderBy(d => d.DateFrom).Select(ToDto).ToList();
    }

    public async Task<List<DayOffDto>> GetProfessionalAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct = default)
    {
        await EnsureProfessionalAsync(barberProfileId, professionalId, ct);
        var rows = await dayOffRepo.FindAsync(d => d.BarberProfileId == barberProfileId && d.ProfessionalId == professionalId, ct);
        return rows.OrderBy(d => d.DateFrom).Select(ToDto).ToList();
    }

    public async Task<DayOffDto> CreateGeneralAsync(Guid barberProfileId, CreateDayOffDto dto, CancellationToken ct = default)
    {
        var dayOff = CreateEntity(barberProfileId, dto, null);
        await dayOffRepo.AddAsync(dayOff, ct);
        await dayOffRepo.SaveChangesAsync(ct);
        return ToDto(dayOff);
    }

    public async Task<DayOffDto> CreateProfessionalAsync(Guid barberProfileId, Guid professionalId, CreateDayOffDto dto, CancellationToken ct = default)
    {
        await EnsureProfessionalAsync(barberProfileId, professionalId, ct);
        var dayOff = CreateEntity(barberProfileId, dto, professionalId);
        await dayOffRepo.AddAsync(dayOff, ct);
        await dayOffRepo.SaveChangesAsync(ct);
        return ToDto(dayOff);
    }

    public async Task DeleteAsync(Guid barberProfileId, Guid dayOffId, CancellationToken ct = default)
    {
        var dayOff = await dayOffRepo.GetByIdAsync(dayOffId, ct);
        if (dayOff == null || dayOff.BarberProfileId != barberProfileId)
            throw new KeyNotFoundException("Folga/fechamento não encontrado.");

        dayOffRepo.Remove(dayOff);
        await dayOffRepo.SaveChangesAsync(ct);
    }

    private async Task EnsureProfessionalAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct)
    {
        var professional = await professionalRepo.GetByIdAsync(professionalId, ct);
        if (professional == null || professional.BarberProfileId != barberProfileId)
            throw new KeyNotFoundException("Profissional não encontrado.");
    }

    private static DayOff CreateEntity(Guid barberProfileId, CreateDayOffDto dto, Guid? professionalId)
    {
        try
        {
            return DayOff.Create(barberProfileId, dto.DateFrom, dto.DateTo, dto.Reason, professionalId);
        }
        catch (ArgumentException ex)
        {
            throw new InvalidOperationException(ex.Message);
        }
    }

    private static DayOffDto ToDto(DayOff d) => new(d.Id, d.ProfessionalId, d.DateFrom, d.DateTo, d.Reason);
}
