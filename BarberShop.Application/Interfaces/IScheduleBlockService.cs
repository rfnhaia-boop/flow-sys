using BarberShop.Application.DTOs;

namespace BarberShop.Application.Interfaces;

public interface IScheduleBlockService
{
    Task<List<ScheduleBlockDto>> GetGeneralAsync(Guid barberProfileId, CancellationToken ct = default);
    Task<List<ScheduleBlockDto>> GetProfessionalAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct = default);
    Task<ScheduleBlockDto> CreateGeneralAsync(Guid barberProfileId, CreateScheduleBlockDto dto, CancellationToken ct = default);
    Task<ScheduleBlockDto> CreateProfessionalAsync(Guid barberProfileId, Guid professionalId, CreateScheduleBlockDto dto, CancellationToken ct = default);
    Task DeleteAsync(Guid barberProfileId, Guid scheduleBlockId, CancellationToken ct = default);
}
