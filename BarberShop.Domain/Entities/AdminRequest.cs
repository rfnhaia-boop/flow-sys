using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public enum AdminRequestStatus { Pending, Approved, Rejected }

public class AdminRequest : BaseEntity
{
    public string Name { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public string? Reason { get; private set; }
    public AdminRequestStatus Status { get; private set; } = AdminRequestStatus.Pending;
    public Guid? ReviewedByUserId { get; private set; }
    public DateTime? ReviewedAt { get; private set; }
    public string? ReviewNote { get; private set; }

    protected AdminRequest() { }

    public static AdminRequest Create(string name, string email, string passwordHash, string? reason)
    {
        return new AdminRequest
        {
            Name = name,
            Email = email,
            PasswordHash = passwordHash,
            Reason = reason,
        };
    }

    public void Approve(Guid reviewedBy, string? note = null)
    {
        Status = AdminRequestStatus.Approved;
        ReviewedByUserId = reviewedBy;
        ReviewedAt = DateTime.UtcNow;
        ReviewNote = note;
        SetUpdated();
    }

    public void Reject(Guid reviewedBy, string? note = null)
    {
        Status = AdminRequestStatus.Rejected;
        ReviewedByUserId = reviewedBy;
        ReviewedAt = DateTime.UtcNow;
        ReviewNote = note;
        SetUpdated();
    }
}
