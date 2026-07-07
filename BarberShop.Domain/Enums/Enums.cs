namespace BarberShop.Domain.Enums;

public enum UserType { Client, Barber, Admin }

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
