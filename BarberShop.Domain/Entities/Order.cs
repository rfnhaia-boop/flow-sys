using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class Order : BaseEntity
{
    public Guid? ClientProfileId { get; private set; }
    public Guid? ReferralBarberId { get; private set; }
    public decimal Total { get; private set; }
    public OrderStatus Status { get; private set; } = OrderStatus.Pending;
    public string? CustomerName { get; private set; }
    public string? CustomerEmail { get; private set; }
    public string? PaymentMethod { get; private set; }

    public ClientProfile? ClientProfile { get; private set; }
    public BarberProfile? ReferralBarber { get; private set; }
    public ICollection<OrderItem> Items { get; private set; } = [];
    public BarberCommission? Commission { get; private set; }

    protected Order() { }

    public static Order Create(Guid? clientProfileId, Guid? referralBarberId,
        decimal total, string? customerName, string? customerEmail)
    {
        return new Order
        {
            ClientProfileId = clientProfileId,
            ReferralBarberId = referralBarberId,
            Total = total,
            CustomerName = customerName,
            CustomerEmail = customerEmail,
        };
    }

    public void MarkPaid(string paymentMethod)
    {
        Status = OrderStatus.Paid;
        PaymentMethod = paymentMethod;
        SetUpdated();
    }

    public void Cancel() { Status = OrderStatus.Cancelled; SetUpdated(); }
    public void Ship()   { Status = OrderStatus.Shipped;   SetUpdated(); }
    public void Deliver(){ Status = OrderStatus.Delivered; SetUpdated(); }
}

public class OrderItem : BaseEntity
{
    public Guid OrderId { get; private set; }
    public Guid ProductId { get; private set; }
    public int Quantity { get; private set; }
    public decimal UnitPrice { get; private set; }
    public string ProductName { get; private set; } = string.Empty;

    public Order Order { get; private set; } = null!;
    public Product Product { get; private set; } = null!;

    protected OrderItem() { }

    public static OrderItem Create(Guid orderId, Guid productId, int quantity,
        decimal unitPrice, string productName)
    {
        return new OrderItem
        {
            OrderId = orderId,
            ProductId = productId,
            Quantity = quantity,
            UnitPrice = unitPrice,
            ProductName = productName,
        };
    }
}

public class BarberCommission : BaseEntity
{
    public Guid OrderId { get; private set; }
    public Guid BarberProfileId { get; private set; }
    public decimal Percentage { get; private set; }
    public decimal Amount { get; private set; }
    public bool IsPaid { get; private set; }

    public Order Order { get; private set; } = null!;
    public BarberProfile BarberProfile { get; private set; } = null!;

    protected BarberCommission() { }

    public static BarberCommission Create(Guid orderId, Guid barberProfileId,
        decimal percentage, decimal orderTotal)
    {
        return new BarberCommission
        {
            OrderId = orderId,
            BarberProfileId = barberProfileId,
            Percentage = percentage,
            Amount = Math.Round(orderTotal * percentage / 100, 2),
        };
    }

    public void MarkPaid() { IsPaid = true; SetUpdated(); }
}
