using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class ProfessionalServiceCommission : BaseEntity
{
    public Guid ProfessionalId { get; private set; }
    public Guid ServiceId { get; private set; }
    public decimal ServiceCommissionPercent { get; private set; }

    public Professional Professional { get; private set; } = null!;
    public Service Service { get; private set; } = null!;

    protected ProfessionalServiceCommission() { }

    public static ProfessionalServiceCommission Create(Guid professionalId, Guid serviceId, decimal serviceCommissionPercent)
    {
        Validate(serviceCommissionPercent);
        return new() { ProfessionalId = professionalId, ServiceId = serviceId, ServiceCommissionPercent = serviceCommissionPercent };
    }

    public void Update(decimal serviceCommissionPercent)
    {
        Validate(serviceCommissionPercent);
        ServiceCommissionPercent = serviceCommissionPercent;
        SetUpdated();
    }

    private static void Validate(decimal value)
    {
        if (value is < 0 or > 100)
            throw new ArgumentOutOfRangeException(nameof(value), "A comissão deve estar entre 0% e 100%.");
    }
}
