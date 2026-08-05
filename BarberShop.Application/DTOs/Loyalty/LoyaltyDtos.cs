using BarberShop.Domain.Enums;

namespace BarberShop.Application.DTOs.Loyalty;

public class LoyaltyPlanDto
{
    public Guid Id { get; set; }
    public Guid BarberProfileId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal MonthlyPrice { get; set; }
    public int? CutsPerMonth { get; set; }
    public bool IsActive { get; set; }
    public List<Guid> EligibleServiceIds { get; set; } = [];
    public List<string> EligibleServiceNames { get; set; } = [];
}

public class UpsertLoyaltyPlanDto
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal MonthlyPrice { get; set; }
    public int? CutsPerMonth { get; set; }
    public bool IsActive { get; set; } = true;
    public List<Guid> EligibleServiceIds { get; set; } = [];
}

public class ClientLoyaltySubscriptionDto
{
    public Guid Id { get; set; }
    public Guid LoyaltyPlanId { get; set; }
    public string LoyaltyPlanName { get; set; } = string.Empty;
    public decimal MonthlyPrice { get; set; }
    public int? CutsPerMonth { get; set; }
    public Guid ClientProfileId { get; set; }
    public string ClientName { get; set; } = string.Empty;
    public Guid BarberProfileId { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? StartedAt { get; set; }
    public DateTime CurrentPeriodStart { get; set; }
    public DateTime CurrentPeriodEnd { get; set; }
    public int CutsUsedThisPeriod { get; set; }
    public int? CutsRemainingThisPeriod { get; set; }
    public List<Guid> EligibleServiceIds { get; set; } = [];
    public List<string> EligibleServiceNames { get; set; } = [];
}

// Agendamento recorrente — cliente escolhe dia(s) da semana + horário e o sistema já cria os
// atendimentos confirmados pra frente, dentro do período atual da assinatura, respeitando o
// limite de cortes do plano (ScheduledAts já vem pronto do frontend, uma data por ocorrência).
public class RecurringBookingRequestDto
{
    public Guid ServiceId { get; set; }
    public Guid? ProfessionalId { get; set; }
    public List<DateTime> ScheduledAts { get; set; } = [];
}

public class RecurringBookingItemResultDto
{
    public DateTime ScheduledAt { get; set; }
    public bool Success { get; set; }
    public Guid? AppointmentId { get; set; }
    public string? Error { get; set; }
}
