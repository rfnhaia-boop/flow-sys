namespace BarberShop.Application.DTOs.Coupons;

public class RedeemCouponResponse
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public UserCouponDto? UserCoupon { get; set; }
}
