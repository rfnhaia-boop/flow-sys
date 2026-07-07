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

    public ICollection<OrderItem> OrderItems { get; private set; } = [];

    protected Product() { }

    public static Product Create(string name, string? description, decimal price,
        ProductCategory category, string? imageUrl, int stock)
    {
        return new Product
        {
            Name = name,
            Description = description,
            Price = price,
            Category = category,
            ImageUrl = imageUrl,
            Stock = stock,
        };
    }

    public void Update(string name, string? description, decimal price,
        ProductCategory category, string? imageUrl, int stock, bool isFeatured)
    {
        Name = name;
        Description = description;
        Price = price;
        Category = category;
        if (imageUrl != null) ImageUrl = imageUrl;
        Stock = stock;
        IsFeatured = isFeatured;
        SetUpdated();
    }

    public void ReduceStock(int qty) { Stock = Math.Max(0, Stock - qty); SetUpdated(); }
}
