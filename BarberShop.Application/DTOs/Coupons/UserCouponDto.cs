using BarberShop.Domain.Enums;

namespace BarberShop.Application.DTOs.Coupons;

public class UserCouponDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid CouponId { get; set; }
    public string UniqueCode { get; set; } = string.Empty;
    public UserCouponStatus Status { get; set; }
    public DateTime? UsedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    
    public CouponDto Coupon { get; set; } = null!;
}
