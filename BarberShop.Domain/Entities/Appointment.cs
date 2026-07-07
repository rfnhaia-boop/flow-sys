using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class Appointment : BaseEntity
{
    public Guid ClientProfileId { get; private set; }
    public Guid BarberProfileId { get; private set; }
    public Guid ServiceId { get; private set; }
    public DateTime ScheduledAt { get; private set; }
    public DateTime EndsAt { get; private set; }
    public AppointmentStatus Status { get; private set; } = AppointmentStatus.Pending;
    public string? Notes { get; private set; }
    public string? CancellationReason { get; private set; }
    public bool ReminderSent { get; private set; }
    public bool IsPaid { get; private set; }
    public DateTime? PaidAt { get; private set; }

    public ClientProfile ClientProfile { get; private set; } = null!;
    public BarberProfile BarberProfile { get; private set; } = null!;
    public Service Service { get; private set; } = null!;
    public Review? Review { get; private set; }

    protected Appointment() { }

    public static Appointment Create(Guid clientProfileId, Guid barberProfileId, Guid serviceId,
        DateTime scheduledAt, int durationMinutes, string? notes = null)
    {
        return new Appointment
        {
            ClientProfileId = clientProfileId,
            BarberProfileId = barberProfileId,
            ServiceId = serviceId,
            ScheduledAt = scheduledAt,
            EndsAt = scheduledAt.AddMinutes(durationMinutes),
            Notes = notes
        };
    }

    public void Confirm()
    {
        Status = AppointmentStatus.Confirmed;
        SetUpdated();
    }

    public void Cancel(string? reason = null)
    {
        Status = AppointmentStatus.Cancelled;
        CancellationReason = reason;
        SetUpdated();
    }

    public void Complete()
    {
        Status = AppointmentStatus.Completed;
        SetUpdated();
    }

    public void Reschedule(DateTime newDateTime, int durationMinutes)
    {
        ScheduledAt = newDateTime;
        EndsAt = newDateTime.AddMinutes(durationMinutes);
        Status = AppointmentStatus.Pending;
        SetUpdated();
    }

    public void MarkReminderSent()
    {
        ReminderSent = true;
        SetUpdated();
    }

    public void MarkPaid()
    {
        IsPaid = true;
        PaidAt = DateTime.UtcNow;
        SetUpdated();
    }
}
