using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class UserCoupon : BaseEntity
{
    public Guid UserId { get; private set; }
    public User User { get; private set; } = null!;

    public Guid CouponId { get; private set; }
    public Coupon Coupon { get; private set; } = null!;

    public string UniqueCode { get; private set; } = string.Empty;
    public UserCouponStatus Status { get; private set; }
    
    public DateTime? UsedAt { get; private set; }

    public Guid? AppointmentId { get; private set; }
    public Appointment? Appointment { get; private set; }

    private UserCoupon() { } // EF Core

    public UserCoupon(Guid userId, Guid couponId, string uniqueCode)
    {
        UserId = userId;
        CouponId = couponId;
        UniqueCode = uniqueCode;
        Status = UserCouponStatus.Available;
    }

    public void MarkAsUsed(Guid? appointmentId = null)
    {
        Status = UserCouponStatus.Used;
        UsedAt = DateTime.UtcNow;
        AppointmentId = appointmentId;
        UpdatedAt = DateTime.UtcNow;
    }

    public void MarkAsExpired()
    {
        Status = UserCouponStatus.Expired;
        UpdatedAt = DateTime.UtcNow;
    }
}
