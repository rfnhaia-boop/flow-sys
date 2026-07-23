using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class Service : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public decimal Price { get; private set; }
    public int DurationMinutes { get; private set; }
    public string Category { get; private set; } = "Corte";
    public string? ImageUrl { get; private set; }

    public BarberProfile BarberProfile { get; private set; } = null!;
    public ICollection<Appointment> Appointments { get; private set; } = [];

    protected Service() { }

    public static Service Create(Guid barberProfileId, string name, decimal price, int durationMinutes, string? description = null, string category = "Corte")
    {
        return new Service
        {
            BarberProfileId = barberProfileId,
            Name = name,
            Price = price,
            DurationMinutes = durationMinutes,
            Description = description,
            Category = category
        };
    }

    public void Update(string name, decimal price, int durationMinutes, string? description, string? imageUrl, string? category = null)
    {
        Name = name;
        Price = price;
        DurationMinutes = durationMinutes;
        Description = description;
        if (imageUrl != null) ImageUrl = imageUrl;
        if (category != null) Category = category;
        SetUpdated();
    }
}
