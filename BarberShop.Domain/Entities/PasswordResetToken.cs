using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class PasswordResetToken : BaseEntity
{
    public Guid UserId { get; private set; }
    public string TokenHash { get; private set; } = string.Empty;
    public DateTime ExpiresAt { get; private set; }
    public DateTime? UsedAt { get; private set; }

    protected PasswordResetToken() { }

    public static PasswordResetToken Create(Guid userId, string tokenHash, DateTime expiresAt)
        => new() { UserId = userId, TokenHash = tokenHash, ExpiresAt = expiresAt };

    public bool IsValid(DateTime now) => UsedAt is null && ExpiresAt > now;

    public void MarkUsed() => UsedAt = DateTime.UtcNow;
}
