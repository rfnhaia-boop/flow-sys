using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;

namespace BarberShop.Application.Services;

// Entrega 3, Bloco 1.7 — CRUD de bloqueios de intervalo (reunião, manutenção etc.). A checagem de
// conflito contra esses bloqueios na hora de agendar/reagendar/atribuir continua em
// AppointmentService (HasScheduleBlockAsync), intocada aqui.
public class ScheduleBlockService(
    IRepository<Professional> professionalRepo,
    IRepository<ScheduleBlock> scheduleBlockRepo) : IScheduleBlockService
{
    public async Task<List<ScheduleBlockDto>> GetGeneralAsync(Guid barberProfileId, CancellationToken ct = default)
    {
        var rows = await scheduleBlockRepo.FindAsync(b => b.BarberProfileId == barberProfileId && b.ProfessionalId == null, ct);
        return rows.OrderBy(b => b.StartAt).Select(ToDto).ToList();
    }

    public async Task<List<ScheduleBlockDto>> GetProfessionalAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct = default)
    {
        await EnsureProfessionalAsync(barberProfileId, professionalId, ct);
        var rows = await scheduleBlockRepo.FindAsync(b => b.BarberProfileId == barberProfileId && b.ProfessionalId == professionalId, ct);
        return rows.OrderBy(b => b.StartAt).Select(ToDto).ToList();
    }

    public async Task<ScheduleBlockDto> CreateGeneralAsync(Guid barberProfileId, CreateScheduleBlockDto dto, CancellationToken ct = default)
    {
        var block = CreateEntity(barberProfileId, dto, null);
        await scheduleBlockRepo.AddAsync(block, ct);
        await scheduleBlockRepo.SaveChangesAsync(ct);
        return ToDto(block);
    }

    public async Task<ScheduleBlockDto> CreateProfessionalAsync(Guid barberProfileId, Guid professionalId, CreateScheduleBlockDto dto, CancellationToken ct = default)
    {
        await EnsureProfessionalAsync(barberProfileId, professionalId, ct);
        var block = CreateEntity(barberProfileId, dto, professionalId);
        await scheduleBlockRepo.AddAsync(block, ct);
        await scheduleBlockRepo.SaveChangesAsync(ct);
        return ToDto(block);
    }

    public async Task DeleteAsync(Guid barberProfileId, Guid scheduleBlockId, CancellationToken ct = default)
    {
        var block = await scheduleBlockRepo.GetByIdAsync(scheduleBlockId, ct);
        if (block == null || block.BarberProfileId != barberProfileId)
            throw new KeyNotFoundException("Bloqueio não encontrado.");

        scheduleBlockRepo.Remove(block);
        await scheduleBlockRepo.SaveChangesAsync(ct);
    }

    private async Task EnsureProfessionalAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct)
    {
        var professional = await professionalRepo.GetByIdAsync(professionalId, ct);
        if (professional == null || professional.BarberProfileId != barberProfileId)
            throw new KeyNotFoundException("Profissional não encontrado.");
    }

    private static ScheduleBlock CreateEntity(Guid barberProfileId, CreateScheduleBlockDto dto, Guid? professionalId)
    {
        try
        {
            return ScheduleBlock.Create(barberProfileId, dto.StartAt, dto.EndAt, dto.Reason, professionalId);
        }
        catch (ArgumentException ex)
        {
            throw new InvalidOperationException(ex.Message);
        }
    }

    private static ScheduleBlockDto ToDto(ScheduleBlock b) => new(b.Id, b.ProfessionalId, b.StartAt, b.EndAt, b.Reason);
}
