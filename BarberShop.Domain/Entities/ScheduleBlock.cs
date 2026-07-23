using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

// Entrega 3, Bloco 1.7 — bloqueio de um intervalo específico dentro do dia (ex.: reunião das 14h
// às 15h, manutenção da cadeira). Diferente de DayOff (fecha o dia inteiro) e de Appointment (é um
// atendimento real de cliente) — ScheduleBlock só existe pra "segurar" um pedaço da agenda sem
// fingir ser um agendamento. Entra nas mesmas checagens de conflito que Appointment já usa.
public class ScheduleBlock : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    // Nulo = bloqueia a barbearia inteira nesse intervalo. Preenchido = só aquele profissional.
    public Guid? ProfessionalId { get; private set; }
    public DateTime StartAt { get; private set; }
    public DateTime EndAt { get; private set; }
    public string? Reason { get; private set; }

    protected ScheduleBlock() { }

    public static ScheduleBlock Create(Guid barberProfileId, DateTime startAt, DateTime endAt, string? reason = null, Guid? professionalId = null)
    {
        if (startAt >= endAt)
            throw new ArgumentException("O horário inicial do bloqueio precisa ser antes do horário final.");

        return new ScheduleBlock { BarberProfileId = barberProfileId, ProfessionalId = professionalId, StartAt = startAt, EndAt = endAt, Reason = reason };
    }
}
