using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class Notification : BaseEntity
{
    public Guid UserId { get; private set; }
    public NotificationType Type { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string Message { get; private set; } = string.Empty;
    public bool IsRead { get; private set; }
    public string? ActionUrl { get; private set; }

    public User User { get; private set; } = null!;

    protected Notification() { }

    public static Notification Create(Guid userId, NotificationType type, string title, string message, string? actionUrl = null)
    {
        return new Notification
        {
            UserId = userId,
            Type = type,
            Title = title,
            Message = message,
            ActionUrl = actionUrl
        };
    }

    public void MarkRead() { IsRead = true; SetUpdated(); }
}
