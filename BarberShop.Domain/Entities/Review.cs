using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class Review : BaseEntity
{
    public Guid AppointmentId { get; private set; }
    public Guid ClientProfileId { get; private set; }
    public Guid BarberProfileId { get; private set; }
    public int Rating { get; private set; }
    public string? Comment { get; private set; }

    public Appointment Appointment { get; private set; } = null!;
    public ClientProfile ClientProfile { get; private set; } = null!;
    public BarberProfile BarberProfile { get; private set; } = null!;

    protected Review() { }

    public static Review Create(Guid appointmentId, Guid clientProfileId, Guid barberProfileId, int rating, string? comment = null)
    {
        if (rating < 1 || rating > 5) throw new ArgumentException("Rating must be between 1 and 5");
        return new Review
        {
            AppointmentId = appointmentId,
            ClientProfileId = clientProfileId,
            BarberProfileId = barberProfileId,
            Rating = rating,
            Comment = comment
        };
    }
}
