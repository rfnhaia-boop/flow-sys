namespace BarberShop.Domain.Enums;

public enum UserType { Client, Barber, Admin, Professional, Receptionist }

// Entrega 3, Bloco 2.14 — papel dentro do vínculo com a barbearia (BarberStaffMembership), não
// no UserType em si. Estruturado pra caber Manager/Assistant depois, sem implementar agora.
public enum StaffRole { Receptionist }

public enum AppointmentEventType
{
    CheckedIn,
    Called,
    Started,
    Completed,
    Cancelled,
    Rescheduled,
    ProfessionalAssigned,
    MarkedNoShow,
}

public enum AppointmentStatus
{
    Pending,
    Confirmed,
    InProgress,
    Completed,
    Cancelled,
    NoShow
}

public enum NotificationType
{
    AppointmentConfirmed,
    AppointmentReminder,
    AppointmentCancelled,
    AppointmentRescheduled,
    NewReview,
    NewFollower,
    Promotional
}

public enum OrderStatus { Pending, Paid, Processing, Shipped, Delivered, Cancelled }
public enum SubscriptionStatus { Active, Expired, Cancelled }
public enum ProductCategory { Cuidados, Ferramentas, Acessorios, Outros }

public enum PaymentReceivedBy { Shop, Professional, App }

public enum SettlementStatus { Pendente, Repassado }

public enum OperationalJourneyStatus { Active, Ended }

public enum OperationalCashMovementType { Entry, Withdrawal }

// Presença do profissional no dia. É independente da Jornada Operacional da
// barbearia, que controla exclusivamente a abertura e o caixa da unidade.
public enum ProfessionalOperationalStatus { Offline, Available, Paused }

// Ciclo de vida da assinatura de um cliente a um plano de fidelidade (mensalidade de cortes).
// PendingPayment: cliente pediu, aguardando o barbeiro confirmar o pagamento (Pix/dinheiro manual).
public enum LoyaltySubscriptionStatus { PendingPayment, Active, Cancelled, Expired }

public enum DayOfWeekEnum
{
    Sunday = 0,
    Monday = 1,
    Tuesday = 2,
    Wednesday = 3,
    Thursday = 4,
    Friday = 5,
    Saturday = 6
}
