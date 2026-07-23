using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public enum UpsellItemType { Product, Service }

public class BookingUpsell : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public UpsellItemType ItemType { get; private set; }
    public Guid? ProductId { get; private set; }
    public Guid? ServiceId { get; private set; }
    public decimal DiscountPercent { get; private set; }
    public int SortOrder { get; private set; }

    public BarberProfile BarberProfile { get; private set; } = null!;
    public Product? Product { get; private set; }
    public Service? Service { get; private set; }

    protected BookingUpsell() { }

    public static BookingUpsell CreateForProduct(Guid barberProfileId, Guid productId, decimal discountPercent, int sortOrder = 0)
    {
        return new BookingUpsell
        {
            BarberProfileId = barberProfileId,
            ItemType = UpsellItemType.Product,
            ProductId = productId,
            DiscountPercent = discountPercent,
            SortOrder = sortOrder,
        };
    }

    public static BookingUpsell CreateForService(Guid barberProfileId, Guid serviceId, decimal discountPercent, int sortOrder = 0)
    {
        return new BookingUpsell
        {
            BarberProfileId = barberProfileId,
            ItemType = UpsellItemType.Service,
            ServiceId = serviceId,
            DiscountPercent = discountPercent,
            SortOrder = sortOrder,
        };
    }

    public void Update(decimal discountPercent, int sortOrder)
    {
        DiscountPercent = discountPercent;
        SortOrder = sortOrder;
        SetUpdated();
    }
}
