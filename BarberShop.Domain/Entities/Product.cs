using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class Product : BaseEntity
{
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public decimal Price { get; private set; }
    public ProductCategory Category { get; private set; }
    public string? ImageUrl { get; private set; }
    public int Stock { get; private set; }
    public bool IsFeatured { get; private set; }
    public Guid? BarberProfileId { get; private set; }
    public BarberProfile? BarberProfile { get; private set; }
    public bool ListInCentralStore { get; private set; }

    public ICollection<OrderItem> OrderItems { get; private set; } = [];

    protected Product() { }

    public static Product Create(string name, string? description, decimal price,
        ProductCategory category, string? imageUrl, int stock, Guid? barberProfileId = null, bool listInCentralStore = false)
    {
        return new Product
        {
            Name = name,
            Description = description,
            Price = price,
            Category = category,
            ImageUrl = imageUrl,
            Stock = stock,
            BarberProfileId = barberProfileId,
            ListInCentralStore = barberProfileId.HasValue && listInCentralStore,
        };
    }

    public void Update(string name, string? description, decimal price,
        ProductCategory category, string? imageUrl, int stock, bool isFeatured, bool? listInCentralStore = null)
    {
        Name = name;
        Description = description;
        Price = price;
        Category = category;
        if (imageUrl != null) ImageUrl = imageUrl;
        Stock = stock;
        IsFeatured = isFeatured;
        if (listInCentralStore.HasValue && BarberProfileId.HasValue) ListInCentralStore = listInCentralStore.Value;
        SetUpdated();
    }

    public void ReduceStock(int qty)
    {
        if (qty <= 0) throw new ArgumentOutOfRangeException(nameof(qty), "A quantidade deve ser positiva.");
        if (qty > Stock) throw new InvalidOperationException("Estoque insuficiente.");
        Stock -= qty;
        SetUpdated();
    }
    public void RestoreStock(int qty) { Stock += qty; SetUpdated(); }
}
