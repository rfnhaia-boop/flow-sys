namespace BarberShop.Application.DTOs;

public record AppointmentDto(
    Guid Id,
    Guid ClientProfileId,
    string ClientName,
    string? ClientPhone,
    string? ClientPhotoUrl,
    Guid BarberProfileId,
    string BarberName,
    string ShopName,
    Guid ServiceId,
    string ServiceName,
    decimal ServicePrice,
    int ServiceDuration,
    string? ServiceImageUrl,
    DateTime ScheduledAt,
    DateTime EndsAt,
    string Status,
    string? Notes,
    string? CancellationReason,
    bool HasReview,
    bool IsPaid,
    DateTime? PaidAt,
    Guid? UserCouponId = null,
    decimal DiscountAmount = 0,
    decimal FinalPrice = 0,
    string? CouponCode = null,
    decimal UpsellsTotal = 0,
    List<AppointmentUpsellItemDto>? UpsellItems = null,
    DateTime? StartedAt = null,
    DateTime? CompletedAt = null,
    Guid? ProfessionalId = null,
    string? ProfessionalName = null,
    decimal? ProfessionalCommissionPercentSnapshot = null,
    decimal? ShopAmount = null,
    decimal? ProfessionalAmount = null,
    string? PaymentReceivedBy = null,
    string? SettlementStatus = null,
    DateTime? SettledAt = null,
    DateTime? ArrivedAt = null,
    DateTime? CalledAt = null,
    // Entrega 3, Bloco 2.8 — derivado de ArrivedAt/CalledAt na hora de montar o DTO, nunca
    // persistido: "AwaitingArrival" | "Waiting" | "Called" | null (não se aplica nesse Status).
    string? OperationalStage = null
);

public record AppointmentUpsellItemDto(
    Guid Id,
    string ItemType,
    string Name,
    decimal OriginalPrice,
    decimal DiscountPercent,
    decimal FinalPrice,
    Guid? ProductId = null,
    int Quantity = 1,
    bool IsPdvSale = false,
    Guid? ServiceId = null
);

public record SellProductDto(Guid ProductId);

public record SellServiceDto(Guid ServiceId);

public record CompleteAppointmentDto(string PaymentReceivedBy);

public record CreateAppointmentDto(
    Guid BarberProfileId,
    Guid ServiceId,
    DateTime ScheduledAt,
    string? Notes,
    List<Guid>? UpsellIds = null,
    Guid? ProfessionalId = null,
    Guid? UserCouponId = null,
    Guid? LoyaltySubscriptionId = null
);

public record CreateWalkInAppointmentDto(
    string ClientName,
    string? ClientPhone,
    Guid ServiceId,
    string? Notes,
    Guid? ProfessionalId = null
);

public record CreateScheduledAppointmentDto(
    string ClientName,
    string? ClientPhone,
    Guid ServiceId,
    DateTime ScheduledAt,
    string? Notes,
    Guid? ProfessionalId = null
);

public record AssignProfessionalDto(Guid? ProfessionalId);

// Bloco "seletor de cliente existente" no walk-in/agendamento pelo balcão.
public record BookingClientDto(
    Guid ClientProfileId,
    string Name,
    string? Phone,
    DateTime LastVisit
);

public record RescheduleAppointmentDto(DateTime NewScheduledAt);

public record CancelAppointmentDto(string? Reason);

public record ReviewDto(
    Guid Id,
    Guid AppointmentId,
    string ClientName,
    string? ClientPhotoUrl,
    int Rating,
    string? Comment,
    DateTime CreatedAt
);

public record CreateReviewDto(int Rating, string? Comment);

public record PostDto(
    Guid Id,
    Guid BarberProfileId,
    string BarberName,
    string ShopName,
    string? ProfilePhotoUrl,
    string? Caption,
    List<string> PhotoUrls,
    int LikesCount,
    int CommentsCount,
    bool IsLikedByCurrentUser,
    DateTime CreatedAt
);

public record CreatePostDto(string? Caption);

public record CommentDto(Guid Id, string UserName, string? UserPhotoUrl, string Content, DateTime CreatedAt);

public record CreateCommentDto(string Content);

public record NotificationDto(
    Guid Id,
    string Type,
    string Title,
    string Message,
    bool IsRead,
    string? ActionUrl,
    DateTime CreatedAt
);

public record FavoriteBarberDto(
    Guid BarberProfileId,
    string ShopName,
    string BarberName,
    string? City,
    string? ProfilePhotoUrl,
    decimal AverageRating
);
