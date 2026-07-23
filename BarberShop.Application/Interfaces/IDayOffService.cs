using BarberShop.Application.DTOs;

namespace BarberShop.Application.Interfaces;

public interface IDayOffService
{
    Task<List<DayOffDto>> GetGeneralAsync(Guid barberProfileId, CancellationToken ct = default);
    Task<List<DayOffDto>> GetProfessionalAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct = default);
    Task<DayOffDto> CreateGeneralAsync(Guid barberProfileId, CreateDayOffDto dto, CancellationToken ct = default);
    Task<DayOffDto> CreateProfessionalAsync(Guid barberProfileId, Guid professionalId, CreateDayOffDto dto, CancellationToken ct = default);
    Task DeleteAsync(Guid barberProfileId, Guid dayOffId, CancellationToken ct = default);
}
