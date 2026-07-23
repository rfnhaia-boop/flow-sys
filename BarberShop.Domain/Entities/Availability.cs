using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class Availability : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    // Nulo = regra padrão da barbearia (vale para todo profissional sem override próprio).
    // Preenchido = grade específica/override de um profissional específico nesse dia da semana.
    // Ausência de linha pra um (barbearia, profissional, dia) = herda a linha geral (ProfessionalId
    // nulo) daquele dia. Uma linha existente com IsWorking=false é um fechamento explícito do
    // profissional naquele dia — não herda o horário geral.
    public Guid? ProfessionalId { get; private set; }
    public DayOfWeekEnum DayOfWeek { get; private set; }
    public int SlotIntervalMinutes { get; private set; } = 30;
    public bool IsWorking { get; private set; } = true;

    public BarberProfile BarberProfile { get; private set; } = null!;
    public ICollection<AvailabilityPeriod> Periods { get; private set; } = [];

    protected Availability() { }

    public static Availability Create(Guid barberProfileId, DayOfWeekEnum dayOfWeek,
        bool isWorking = true, int slotIntervalMinutes = 30, Guid? professionalId = null)
    {
        if (slotIntervalMinutes <= 0)
            throw new ArgumentOutOfRangeException(nameof(slotIntervalMinutes), "O intervalo de slot precisa ser maior que zero.");

        return new Availability
        {
            BarberProfileId = barberProfileId,
            ProfessionalId = professionalId,
            DayOfWeek = dayOfWeek,
            IsWorking = isWorking,
            SlotIntervalMinutes = slotIntervalMinutes,
        };
    }

    public void UpdateHeader(bool isWorking, int slotIntervalMinutes)
    {
        if (slotIntervalMinutes <= 0)
            throw new ArgumentOutOfRangeException(nameof(slotIntervalMinutes), "O intervalo de slot precisa ser maior que zero.");

        IsWorking = isWorking;
        SlotIntervalMinutes = slotIntervalMinutes;
        SetUpdated();
    }
}

// Um período de funcionamento dentro de um dia de Availability. Um dia com "manhã e tarde" vira
// dois AvailabilityPeriod (o intervalo de almoço é simplesmente o buraco entre os dois períodos —
// não precisa de campo próprio). Um serviço só pode começar se terminar dentro do MESMO período;
// nunca atravessa o buraco entre dois períodos.
public class AvailabilityPeriod : BaseEntity
{
    public Guid AvailabilityId { get; private set; }
    public TimeSpan StartTime { get; private set; }
    public TimeSpan EndTime { get; private set; }

    public Availability Availability { get; private set; } = null!;

    protected AvailabilityPeriod() { }

    public static AvailabilityPeriod Create(Guid availabilityId, TimeSpan startTime, TimeSpan endTime)
    {
        if (startTime >= endTime)
            throw new ArgumentException("O horário inicial do período precisa ser antes do horário final.");

        return new AvailabilityPeriod
        {
            AvailabilityId = availabilityId,
            StartTime = startTime,
            EndTime = endTime,
        };
    }
}

// Entrega 3, Bloco 1.5/1.6 — cobre folga de um dia só e férias por intervalo com a mesma
// estrutura (DateFrom == DateTo é uma folga de um dia; DateTo > DateFrom é um intervalo). Não
// depende de uma Availability específica: bloqueia por (barbearia, profissional?, intervalo de
// datas) direto, então funciona mesmo cobrindo vários dias da semana numa férias de 2 semanas.
public class DayOff : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    // Nulo = a barbearia inteira fecha nesse intervalo. Preenchido = só aquele profissional.
    public Guid? ProfessionalId { get; private set; }
    public DateTime DateFrom { get; private set; }
    public DateTime DateTo { get; private set; }
    public string? Reason { get; private set; }

    protected DayOff() { }

    public static DayOff Create(Guid barberProfileId, DateTime dateFrom, DateTime? dateTo = null, string? reason = null, Guid? professionalId = null)
    {
        var from = dateFrom.Date;
        var to = (dateTo ?? dateFrom).Date;
        if (to < from)
            throw new ArgumentException("A data final não pode ser antes da data inicial.");

        return new DayOff { BarberProfileId = barberProfileId, ProfessionalId = professionalId, DateFrom = from, DateTo = to, Reason = reason };
    }
}
