namespace BarberShop.Application.DTOs;

public record AppointmentDto(
    Guid Id,
    Guid ClientProfileId,
    string ClientName,
    string? ClientPhone,
    Guid BarberProfileId,
    string BarberName,
    string ShopName,
    Guid ServiceId,
    string ServiceName,
    decimal ServicePrice,
    int ServiceDuration,
    DateTime ScheduledAt,
    DateTime EndsAt,
    string Status,
    string? Notes,
    string? CancellationReason,
    bool HasReview,
    bool IsPaid,
    DateTime? PaidAt
);

public record CreateAppointmentDto(
    Guid BarberProfileId,
    Guid ServiceId,
    DateTime ScheduledAt,
    string? Notes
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
