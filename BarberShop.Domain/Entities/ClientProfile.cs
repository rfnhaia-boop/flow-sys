using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class ClientProfile : BaseEntity
{
    public Guid UserId { get; private set; }
    public int TotalAppointments { get; private set; }
    public int LoyaltyPoints { get; private set; }

    public User User { get; private set; } = null!;
    public ICollection<Appointment> Appointments { get; private set; } = [];
    public ICollection<Review> Reviews { get; private set; } = [];
    public ICollection<Favorite> Favorites { get; private set; } = [];

    protected ClientProfile() { }

    public static ClientProfile Create(Guid userId) => new() { UserId = userId };

    public void IncrementAppointments()
    {
        TotalAppointments++;
        LoyaltyPoints += 10;
        SetUpdated();
    }
}
