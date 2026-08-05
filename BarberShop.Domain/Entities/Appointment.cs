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
    public DateTime? StartedAt { get; private set; }
    public DateTime? CompletedAt { get; private set; }
    public Guid? ProfessionalId { get; private set; }

    // Entrega 3, Bloco 2.8/2.9/2.11 — presença física no dia é um eixo separado do ciclo de vida
    // do agendamento (Status). "Chegou"/"na fila"/"chamado" são derivados destes timestamps na
    // hora de montar o DTO, nunca um Status próprio — evita duplicar fonte de verdade e não mexe
    // em nenhuma regra do motor (BlocksSlot, autoatribuição, financeiro) que já lê só o Status.
    public DateTime? ArrivedAt { get; private set; }
    public Guid? CheckedInByUserId { get; private set; }
    public DateTime? CalledAt { get; private set; }

    public Guid? UserCouponId { get; private set; }
    // Corte consumido de um plano de fidelidade ativo (assinatura mensal) — mutuamente exclusivo
    // com UserCouponId na prática (o cliente escolhe um ou outro na hora de agendar).
    public Guid? ClientLoyaltySubscriptionId { get; private set; }
    public decimal DiscountAmount { get; private set; }
    public decimal FinalPrice { get; private set; }
    public decimal UpsellsTotal { get; private set; }

    public decimal? ProfessionalCommissionPercentSnapshot { get; private set; }
    public decimal? ShopAmount { get; private set; }
    public decimal? ProfessionalAmount { get; private set; }
    public PaymentReceivedBy? PaymentReceivedBy { get; private set; }
    public SettlementStatus? SettlementStatus { get; private set; }
    public DateTime? SettledAt { get; private set; }

    public ClientProfile ClientProfile { get; private set; } = null!;
    public BarberProfile BarberProfile { get; private set; } = null!;
    public Service Service { get; private set; } = null!;
    public Review? Review { get; private set; }
    public UserCoupon? UserCoupon { get; private set; }
    public Professional? Professional { get; private set; }
    public ICollection<AppointmentUpsellItem> UpsellItems { get; private set; } = [];

    protected Appointment() { }

    public static Appointment Create(Guid clientProfileId, Guid barberProfileId, Guid serviceId,
        DateTime scheduledAt, int durationMinutes, string? notes = null, Guid? professionalId = null)
    {
        return new Appointment
        {
            ClientProfileId = clientProfileId,
            BarberProfileId = barberProfileId,
            ServiceId = serviceId,
            ScheduledAt = scheduledAt,
            EndsAt = scheduledAt.AddMinutes(durationMinutes),
            Notes = notes,
            ProfessionalId = professionalId,
        };
    }

    public void AssignProfessional(Guid? professionalId)
    {
        ProfessionalId = professionalId;
        SetUpdated();
    }

    public void Confirm()
    {
        if (Status != AppointmentStatus.Pending)
            throw new InvalidOperationException("Somente atendimentos pendentes podem ser confirmados.");
        Status = AppointmentStatus.Confirmed;
        SetUpdated();
    }

    public void Cancel(string? reason = null)
    {
        if (Status is AppointmentStatus.Completed or AppointmentStatus.Cancelled or AppointmentStatus.NoShow)
            throw new InvalidOperationException("Este atendimento não pode mais ser cancelado.");
        Status = AppointmentStatus.Cancelled;
        CancellationReason = reason;
        SetUpdated();
    }

    public void Start()
    {
        if (Status != AppointmentStatus.Confirmed)
            throw new InvalidOperationException("Somente atendimentos confirmados podem ser iniciados.");
        Status = AppointmentStatus.InProgress;
        StartedAt = DateTime.UtcNow;
        SetUpdated();
    }

    public void CheckIn(Guid checkedInByUserId)
    {
        if (Status != AppointmentStatus.Confirmed)
            throw new InvalidOperationException("Somente atendimentos confirmados podem fazer check-in.");
        if (ArrivedAt != null)
            throw new InvalidOperationException("Este atendimento já fez check-in.");
        ArrivedAt = DateTime.UtcNow;
        CheckedInByUserId = checkedInByUserId;
        SetUpdated();
    }

    public void MarkCalled()
    {
        if (ArrivedAt == null)
            throw new InvalidOperationException("O cliente ainda não fez check-in.");
        if (Status != AppointmentStatus.Confirmed)
            throw new InvalidOperationException("Este atendimento não está mais aguardando na fila.");
        CalledAt = DateTime.UtcNow;
        SetUpdated();
    }

    public void MarkNoShow()
    {
        if (Status != AppointmentStatus.Confirmed)
            throw new InvalidOperationException("Somente atendimentos confirmados podem ser marcados como não compareceu.");
        Status = AppointmentStatus.NoShow;
        SetUpdated();
    }

    public void Complete()
    {
        if (Status != AppointmentStatus.InProgress)
            throw new InvalidOperationException("Somente atendimentos em andamento podem ser concluídos.");
        Status = AppointmentStatus.Completed;
        CompletedAt = DateTime.UtcNow;
        SetUpdated();
    }

    public void RecordFinancialSplit(decimal commissionPercent, decimal shopAmount, decimal professionalAmount, Enums.PaymentReceivedBy paymentReceivedBy)
    {
        ProfessionalCommissionPercentSnapshot = commissionPercent;
        ShopAmount = shopAmount;
        ProfessionalAmount = professionalAmount;
        PaymentReceivedBy = paymentReceivedBy;
        SettlementStatus = Enums.SettlementStatus.Pendente;
        SetUpdated();
    }

    public void MarkSettled()
    {
        SettlementStatus = Enums.SettlementStatus.Repassado;
        SettledAt = DateTime.UtcNow;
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
        if (Status == AppointmentStatus.Pending)
            throw new InvalidOperationException("Aguarde a confirmação da barbearia antes de pagar.");
        if (Status is AppointmentStatus.Cancelled or AppointmentStatus.NoShow)
            throw new InvalidOperationException("Não é possível pagar um atendimento cancelado.");
        IsPaid = true;
        PaidAt = DateTime.UtcNow;
        SetUpdated();
    }

    public void ApplyCoupon(Guid userCouponId, decimal discountAmount, decimal finalPrice)
    {
        UserCouponId = userCouponId;
        DiscountAmount = discountAmount;
        FinalPrice = finalPrice;
        SetUpdated();
    }

    public void SetFinalPrice(decimal price)
    {
        FinalPrice = price;
    }

    // Corte coberto por assinatura de fidelidade: o valor do serviço em si já foi pago na
    // mensalidade (discountAmount = preço cheio do serviço, é ele que RecordFinancialSplit
    // subtrai da receita ao fechar financeiro/comissão), mas upsells adicionados no checkout
    // continuam sendo cobrados do cliente normalmente — por isso FinalPrice não zera direto,
    // e sim vira só o que sobra depois de descontar o serviço.
    public void ApplyLoyaltyPlan(Guid subscriptionId, decimal discountAmount)
    {
        ClientLoyaltySubscriptionId = subscriptionId;
        DiscountAmount = discountAmount;
        FinalPrice = UpsellsTotal;
        SetUpdated();
    }

    public void SetUpsellsTotal(decimal total)
    {
        UpsellsTotal = total;
        SetUpdated();
    }
}
