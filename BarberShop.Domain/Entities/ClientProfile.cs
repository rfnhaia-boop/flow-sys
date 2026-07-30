using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class ClientProfile : BaseEntity
{
    public Guid UserId { get; private set; }
    public int TotalAppointments { get; private set; }
    public int LoyaltyPoints { get; private set; }

    // Preenchido quando o barbeiro cadastra o cliente manualmente (aba "Meus Clientes"),
    // antes de existir qualquer agendamento — sem isso o cliente nunca aparecia na lista,
    // já que GetMyClients dependia só de Appointments pra ligar cliente a barbeiro.
    public Guid? AddedByBarberProfileId { get; private set; }

    public User User { get; private set; } = null!;
    public ICollection<Appointment> Appointments { get; private set; } = [];
    public ICollection<Review> Reviews { get; private set; } = [];
    public ICollection<Favorite> Favorites { get; private set; } = [];

    protected ClientProfile() { }

    public static ClientProfile Create(Guid userId) => new() { UserId = userId };

    public void AssignAddedByBarber(Guid barberProfileId)
    {
        AddedByBarberProfileId = barberProfileId;
        SetUpdated();
    }

    public void IncrementAppointments()
    {
        TotalAppointments++;
        LoyaltyPoints += 10;
        SetUpdated();
    }
}
