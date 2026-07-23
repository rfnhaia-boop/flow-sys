using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class BarberPromotion : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public BarberProfile BarberProfile { get; private set; } = null!;

    public Guid PromotionId { get; private set; }
    public Promotion Promotion { get; private set; } = null!;

    private BarberPromotion() { }

    public BarberPromotion(Guid barberProfileId, Guid promotionId)
    {
        BarberProfileId = barberProfileId;
        PromotionId = promotionId;
    }
}
