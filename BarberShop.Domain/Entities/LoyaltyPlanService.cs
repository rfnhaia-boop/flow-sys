using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

// Serviço elegível para ser consumido como "corte" dentro de um plano de fidelidade.
public class LoyaltyPlanService : BaseEntity
{
    public Guid LoyaltyPlanId { get; private set; }
    public LoyaltyPlan? LoyaltyPlan { get; private set; }

    public Guid ServiceId { get; private set; }
    public Service? Service { get; private set; }

    private LoyaltyPlanService() { } // EF Core

    public LoyaltyPlanService(Guid loyaltyPlanId, Guid serviceId)
    {
        LoyaltyPlanId = loyaltyPlanId;
        ServiceId = serviceId;
    }
}
