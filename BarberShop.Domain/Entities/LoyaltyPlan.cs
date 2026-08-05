using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

// Plano de fidelidade do barbeiro: mensalidade cobrindo N cortes/mês (ou ilimitado),
// restrita aos serviços que o barbeiro marcar como elegíveis (LoyaltyPlanService).
public class LoyaltyPlan : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public BarberProfile? BarberProfile { get; private set; }

    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public decimal MonthlyPrice { get; private set; }

    // null = cortes ilimitados por mês
    public int? CutsPerMonth { get; private set; }

    public bool IsActive { get; private set; }

    public ICollection<LoyaltyPlanService> EligibleServices { get; private set; } = [];
    public ICollection<ClientLoyaltySubscription> Subscriptions { get; private set; } = [];

    private LoyaltyPlan() { } // EF Core

    public LoyaltyPlan(Guid barberProfileId, string name, string? description, decimal monthlyPrice, int? cutsPerMonth)
    {
        BarberProfileId = barberProfileId;
        Name = name;
        Description = description;
        MonthlyPrice = monthlyPrice;
        CutsPerMonth = cutsPerMonth;
        IsActive = true;
    }

    public void Update(string name, string? description, decimal monthlyPrice, int? cutsPerMonth, bool isActive)
    {
        Name = name;
        Description = description;
        MonthlyPrice = monthlyPrice;
        CutsPerMonth = cutsPerMonth;
        IsActive = isActive;
        SetUpdated();
    }
}
