using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

// Assinatura de um cliente a um plano de fidelidade de um barbeiro específico.
// Pagamento é sempre confirmado manualmente pelo barbeiro (Pix/dinheiro), sem gateway.
public class ClientLoyaltySubscription : BaseEntity
{
    public Guid ClientProfileId { get; private set; }
    public ClientProfile? ClientProfile { get; private set; }

    public Guid LoyaltyPlanId { get; private set; }
    public LoyaltyPlan? LoyaltyPlan { get; private set; }

    public Guid BarberProfileId { get; private set; }
    public BarberProfile? BarberProfile { get; private set; }

    public LoyaltySubscriptionStatus Status { get; private set; }

    public DateTime? StartedAt { get; private set; }
    public DateTime CurrentPeriodStart { get; private set; }
    public DateTime CurrentPeriodEnd { get; private set; }
    public int CutsUsedThisPeriod { get; private set; }

    public Guid? ConfirmedByUserId { get; private set; }
    public DateTime? ConfirmedAt { get; private set; }

    private ClientLoyaltySubscription() { } // EF Core

    public static ClientLoyaltySubscription Request(Guid clientProfileId, Guid loyaltyPlanId, Guid barberProfileId)
    {
        var now = DateTime.UtcNow;
        return new ClientLoyaltySubscription
        {
            ClientProfileId = clientProfileId,
            LoyaltyPlanId = loyaltyPlanId,
            BarberProfileId = barberProfileId,
            Status = LoyaltySubscriptionStatus.PendingPayment,
            CurrentPeriodStart = now,
            CurrentPeriodEnd = now.AddMonths(1),
        };
    }

    public void ConfirmPayment(Guid confirmedByUserId)
    {
        if (Status != LoyaltySubscriptionStatus.PendingPayment)
            throw new InvalidOperationException("Somente assinaturas pendentes de pagamento podem ser confirmadas.");

        var now = DateTime.UtcNow;
        Status = LoyaltySubscriptionStatus.Active;
        StartedAt = now;
        CurrentPeriodStart = now;
        CurrentPeriodEnd = now.AddMonths(1);
        ConfirmedByUserId = confirmedByUserId;
        ConfirmedAt = now;
        SetUpdated();
    }

    // Renova o ciclo mensal quando o período atual expirou, zerando o consumo.
    public void RenewPeriodIfNeeded()
    {
        if (Status != LoyaltySubscriptionStatus.Active) return;
        if (DateTime.UtcNow < CurrentPeriodEnd) return;

        CurrentPeriodStart = CurrentPeriodEnd;
        CurrentPeriodEnd = CurrentPeriodStart.AddMonths(1);
        CutsUsedThisPeriod = 0;
        SetUpdated();
    }

    public void ConsumeCut()
    {
        CutsUsedThisPeriod++;
        SetUpdated();
    }

    public void Cancel()
    {
        Status = LoyaltySubscriptionStatus.Cancelled;
        SetUpdated();
    }
}
