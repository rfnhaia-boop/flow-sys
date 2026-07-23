using BarberShop.Application.DTOs.Coupons;

namespace BarberShop.Application.Interfaces;

public interface ICouponService
{
    Task<IEnumerable<CouponDto>> GetActiveCouponsAsync(CancellationToken cancellationToken = default);
    Task<IEnumerable<UserCouponDto>> GetUserCouponsAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<RedeemCouponResponse> RedeemCouponAsync(Guid userId, Guid couponId, CancellationToken cancellationToken = default);
    Task<RedeemCouponResponse> GenerateRandomCouponAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<RedeemCouponResponse> GrantCouponAsync(Guid barberUserId, Guid couponId, Guid clientUserId, CancellationToken cancellationToken = default);
    Task<CouponDto> CreateCouponAsync(CouponDto couponDto, CancellationToken cancellationToken = default);
}
