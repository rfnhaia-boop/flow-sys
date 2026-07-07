using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class BarberSubscription : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public string PlanName { get; private set; } = "Pro";
    public decimal MonthlyPrice { get; private set; } = 49m;
    public SubscriptionStatus Status { get; private set; } = SubscriptionStatus.Active;
    public DateTime StartsAt { get; private set; }
    public DateTime ExpiresAt { get; private set; }
    public string? PaymentMethod { get; private set; }

    public BarberProfile BarberProfile { get; private set; } = null!;

    protected BarberSubscription() { }

    public static BarberSubscription Create(Guid barberProfileId, string paymentMethod)
    {
        var now = DateTime.UtcNow;
        return new BarberSubscription
        {
            BarberProfileId = barberProfileId,
            StartsAt = now,
            ExpiresAt = now.AddMonths(1),
            PaymentMethod = paymentMethod,
            Status = SubscriptionStatus.Active,
        };
    }

    public void Renew(string paymentMethod)
    {
        var now = DateTime.UtcNow;
        StartsAt = now;
        ExpiresAt = (Status == SubscriptionStatus.Active && ExpiresAt > now)
            ? ExpiresAt.AddMonths(1)
            : now.AddMonths(1);
        Status = SubscriptionStatus.Active;
        PaymentMethod = paymentMethod;
        SetUpdated();
    }

    public bool IsValid => Status == SubscriptionStatus.Active && ExpiresAt > DateTime.UtcNow;

    public void Expire() { Status = SubscriptionStatus.Expired; SetUpdated(); }
}
