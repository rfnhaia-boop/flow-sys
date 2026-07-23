using BarberShop.Application.DTOs;

namespace BarberShop.Application.Interfaces;

public interface IAvailabilityService
{
    Task<List<AvailabilityDayDto>> GetGeneralAsync(Guid barberProfileId, CancellationToken ct = default);
    Task SetGeneralAsync(Guid barberProfileId, List<SetAvailabilityDayDto> days, CancellationToken ct = default);
    Task<List<AvailabilityDayDto>> GetProfessionalAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct = default);
    Task SetProfessionalAsync(Guid barberProfileId, Guid professionalId, List<SetAvailabilityDayDto> days, CancellationToken ct = default);
    Task DeleteProfessionalOverridesAsync(Guid barberProfileId, Guid professionalId, CancellationToken ct = default);
}
