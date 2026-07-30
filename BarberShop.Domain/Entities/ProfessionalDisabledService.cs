using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

// A ausência de linha aqui = profissional atende o serviço (comportamento padrão).
// A presença de uma linha = profissional NÃO atende esse serviço da barbearia.
public class ProfessionalDisabledService : BaseEntity
{
    public Guid ProfessionalId { get; private set; }
    public Guid ServiceId { get; private set; }

    public Professional Professional { get; private set; } = null!;
    public Service Service { get; private set; } = null!;

    protected ProfessionalDisabledService() { }

    public static ProfessionalDisabledService Create(Guid professionalId, Guid serviceId)
        => new() { ProfessionalId = professionalId, ServiceId = serviceId };
}
