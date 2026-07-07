using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class Favorite : BaseEntity
{
    public Guid ClientProfileId { get; private set; }
    public Guid BarberProfileId { get; private set; }

    public ClientProfile ClientProfile { get; private set; } = null!;
    public BarberProfile BarberProfile { get; private set; } = null!;

    protected Favorite() { }

    public static Favorite Create(Guid clientProfileId, Guid barberProfileId)
        => new() { ClientProfileId = clientProfileId, BarberProfileId = barberProfileId };
}
