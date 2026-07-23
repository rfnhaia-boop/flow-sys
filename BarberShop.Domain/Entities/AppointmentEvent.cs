using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

// Entrega 3, Bloco 2.14 — histórico operacional de um Appointment (quem fez o quê e quando),
// sem precisar de uma coluna *ByUserId nova pra cada ação nova. CreatedAt (herdado de BaseEntity)
// já é o momento em que o evento aconteceu — não duplica em um OccurredAt à parte.
public class AppointmentEvent : BaseEntity
{
    public Guid AppointmentId { get; private set; }
    public AppointmentEventType EventType { get; private set; }
    public Guid PerformedByUserId { get; private set; }
    public string? Metadata { get; private set; }

    protected AppointmentEvent() { }

    public static AppointmentEvent Create(Guid appointmentId, AppointmentEventType eventType, Guid performedByUserId, string? metadata = null)
    {
        return new AppointmentEvent { AppointmentId = appointmentId, EventType = eventType, PerformedByUserId = performedByUserId, Metadata = metadata };
    }
}
