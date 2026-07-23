using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class AppointmentUpsellItem : BaseEntity
{
    public Guid AppointmentId { get; private set; }
    public UpsellItemType ItemType { get; private set; }
    public Guid? ProductId { get; private set; }
    public Guid? ServiceId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public decimal OriginalPrice { get; private set; }
    public decimal DiscountPercent { get; private set; }
    public decimal FinalPrice { get; private set; }
    public int Quantity { get; private set; } = 1;
    public bool IsPdvSale { get; private set; }

    public Appointment Appointment { get; private set; } = null!;

    protected AppointmentUpsellItem() { }

    public static AppointmentUpsellItem FromUpsell(Guid appointmentId, BookingUpsell upsell, string name, decimal originalPrice)
    {
        var finalPrice = Math.Round(originalPrice * (1 - upsell.DiscountPercent / 100), 2);
        return new AppointmentUpsellItem
        {
            AppointmentId = appointmentId,
            ItemType = upsell.ItemType,
            ProductId = upsell.ProductId,
            ServiceId = upsell.ServiceId,
            Name = name,
            OriginalPrice = originalPrice,
            DiscountPercent = upsell.DiscountPercent,
            FinalPrice = finalPrice,
        };
    }

    public static AppointmentUpsellItem FromProductSale(Guid appointmentId, Product product)
    {
        return new AppointmentUpsellItem
        {
            AppointmentId = appointmentId,
            ItemType = UpsellItemType.Product,
            ProductId = product.Id,
            Name = product.Name,
            OriginalPrice = product.Price,
            DiscountPercent = 0,
            FinalPrice = product.Price,
            Quantity = 1,
            IsPdvSale = true,
        };
    }

    public static AppointmentUpsellItem FromServiceSale(Guid appointmentId, Service service)
    {
        return new AppointmentUpsellItem
        {
            AppointmentId = appointmentId,
            ItemType = UpsellItemType.Service,
            ServiceId = service.Id,
            Name = service.Name,
            OriginalPrice = service.Price,
            DiscountPercent = 0,
            FinalPrice = service.Price,
            Quantity = 1,
            IsPdvSale = true,
        };
    }

    public void IncrementQuantity(decimal unitPrice)
    {
        Quantity += 1;
        OriginalPrice = unitPrice * Quantity;
        FinalPrice = unitPrice * Quantity;
        SetUpdated();
    }

    public bool DecrementQuantity(decimal unitPrice)
    {
        Quantity -= 1;
        OriginalPrice = unitPrice * Quantity;
        FinalPrice = unitPrice * Quantity;
        SetUpdated();
        return Quantity <= 0;
    }
}
