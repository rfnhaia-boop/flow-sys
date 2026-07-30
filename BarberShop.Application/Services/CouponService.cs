using BarberShop.Application.DTOs.Coupons;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;
using BarberShop.Domain.Enums;

namespace BarberShop.Application.Services;

public class CouponService(
    IRepository<Coupon> couponRepo,
    IRepository<UserCoupon> userCouponRepo,
    IUserRepository userRepo,
    IBarberRepository barberRepo,
    IRepository<Service> serviceRepo) : ICouponService
{
    public async Task<IEnumerable<CouponDto>> GetActiveCouponsAsync(CancellationToken cancellationToken = default)
    {
        var coupons = await couponRepo.FindAsync(c => c.IsActive, cancellationToken);
        return await Task.WhenAll(coupons.Select(c => MapToDtoAsync(c, cancellationToken)));
    }

    public async Task<IEnumerable<UserCouponDto>> GetUserCouponsAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var userCoupons = await userCouponRepo.FindAsync(uc => uc.UserId == userId && uc.Status != UserCouponStatus.Expired, cancellationToken);
        var activeCoupons = await couponRepo.FindAsync(c => c.IsActive, cancellationToken);

        var dtos = await Task.WhenAll(userCoupons.Select(async uc =>
        {
            var coupon = activeCoupons.FirstOrDefault(c => c.Id == uc.CouponId);
            if (coupon == null) return null!;
            return new UserCouponDto
            {
                Id = uc.Id,
                UserId = uc.UserId,
                CouponId = uc.CouponId,
                UniqueCode = uc.UniqueCode,
                Status = uc.Status,
                UsedAt = uc.UsedAt,
                CreatedAt = uc.CreatedAt,
                Coupon = await MapToDtoAsync(coupon, cancellationToken)
            };
        }));
        return dtos.Where(x => x != null);
    }

    public async Task<RedeemCouponResponse> RedeemCouponAsync(Guid userId, Guid couponId, CancellationToken cancellationToken = default)
    {
        var user = await userRepo.GetByIdAsync(userId, cancellationToken);
        if (user == null)
            return new RedeemCouponResponse { Success = false, Message = "Usuário não encontrado." };

        var coupon = await couponRepo.GetByIdAsync(couponId, cancellationToken);
        if (coupon == null || !coupon.IsActive)
            return new RedeemCouponResponse { Success = false, Message = "Cupom não encontrado ou inativo." };

        var existingRedemptions = await userCouponRepo.FindAsync(uc => uc.UserId == userId && uc.CouponId == couponId, cancellationToken);
        if (existingRedemptions.Any())
            return new RedeemCouponResponse { Success = false, Message = "Você já resgatou este cupom." };

        if (coupon.TotalLimit.HasValue)
        {
            var allRedemptions = await userCouponRepo.FindAsync(uc => uc.CouponId == couponId, cancellationToken);
            if (allRedemptions.Count() >= coupon.TotalLimit.Value)
                return new RedeemCouponResponse { Success = false, Message = "Limite de resgates para este cupom atingido." };
        }

        var uniqueCode = $"{coupon.CodePrefix}-{GenerateRandomHash(4)}";

        var userCoupon = new UserCoupon(userId, couponId, uniqueCode);
        await userCouponRepo.AddAsync(userCoupon, cancellationToken);
        await userCouponRepo.SaveChangesAsync(cancellationToken);

        return new RedeemCouponResponse
        {
            Success = true,
            Message = "Cupom resgatado com sucesso!",
            UserCoupon = new UserCouponDto
            {
                Id = userCoupon.Id,
                UserId = userCoupon.UserId,
                CouponId = userCoupon.CouponId,
                UniqueCode = userCoupon.UniqueCode,
                Status = userCoupon.Status,
                UsedAt = userCoupon.UsedAt,
                CreatedAt = userCoupon.CreatedAt,
                Coupon = await MapToDtoAsync(coupon, cancellationToken)
            }
        };
    }

    public async Task<RedeemCouponResponse> GenerateRandomCouponAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await userRepo.GetByIdAsync(userId, cancellationToken);
        if (user == null)
            return new RedeemCouponResponse { Success = false, Message = "Usuário não encontrado." };

        // Verifica se já tem algum cupom
        var existingCoupons = await userCouponRepo.FindAsync(uc => uc.UserId == userId, cancellationToken);
        if (existingCoupons.Any())
            return new RedeemCouponResponse { Success = false, Message = "Você já gerou o seu cupom." };

        var activeCoupons = (await couponRepo.FindAsync(c => c.IsActive, cancellationToken)).ToList();
        if (!activeCoupons.Any())
            return new RedeemCouponResponse { Success = false, Message = "Nenhum cupom ativo no momento." };

        // Sorteia 1 cupom
        var random = new Random();
        var selectedCoupon = activeCoupons[random.Next(activeCoupons.Count)];

        var uniqueCode = $"{selectedCoupon.CodePrefix}-{GenerateRandomHash(4)}";
        var userCoupon = new UserCoupon(userId, selectedCoupon.Id, uniqueCode);
        
        await userCouponRepo.AddAsync(userCoupon, cancellationToken);
        await userCouponRepo.SaveChangesAsync(cancellationToken);

        return new RedeemCouponResponse
        {
            Success = true,
            Message = "Cupom gerado com sucesso!",
            UserCoupon = new UserCouponDto
            {
                Id = userCoupon.Id,
                UserId = userCoupon.UserId,
                CouponId = userCoupon.CouponId,
                UniqueCode = userCoupon.UniqueCode,
                Status = userCoupon.Status,
                UsedAt = userCoupon.UsedAt,
                CreatedAt = userCoupon.CreatedAt,
                Coupon = await MapToDtoAsync(selectedCoupon, cancellationToken)
            }
        };
    }

    public async Task<RedeemCouponResponse> GrantCouponAsync(Guid barberUserId, Guid couponId, Guid clientUserId, CancellationToken cancellationToken = default)
    {
        var barber = await barberRepo.GetByUserIdAsync(barberUserId, cancellationToken);
        if (barber == null)
            return new RedeemCouponResponse { Success = false, Message = "Barbeiro não encontrado." };

        var coupon = await couponRepo.GetByIdAsync(couponId, cancellationToken);
        if (coupon == null || !coupon.IsActive)
            return new RedeemCouponResponse { Success = false, Message = "Cupom não encontrado ou inativo." };
        if (coupon.TargetBarberId.HasValue && coupon.TargetBarberId != barber.Id)
            return new RedeemCouponResponse { Success = false, Message = "Esse cupom não é da sua barbearia." };

        var client = await userRepo.GetByIdAsync(clientUserId, cancellationToken);
        if (client == null)
            return new RedeemCouponResponse { Success = false, Message = "Cliente não encontrado." };

        var existingGrants = await userCouponRepo.FindAsync(uc => uc.UserId == clientUserId && uc.CouponId == couponId, cancellationToken);
        if (existingGrants.Any())
            return new RedeemCouponResponse { Success = false, Message = "Esse cliente já tem esse cupom." };

        if (coupon.TotalLimit.HasValue)
        {
            var allRedemptions = await userCouponRepo.FindAsync(uc => uc.CouponId == couponId, cancellationToken);
            if (allRedemptions.Count() >= coupon.TotalLimit.Value)
                return new RedeemCouponResponse { Success = false, Message = "Limite de resgates para este cupom atingido." };
        }

        var uniqueCode = $"{coupon.CodePrefix}-{GenerateRandomHash(4)}";
        var userCoupon = new UserCoupon(clientUserId, couponId, uniqueCode);
        await userCouponRepo.AddAsync(userCoupon, cancellationToken);
        await userCouponRepo.SaveChangesAsync(cancellationToken);

        return new RedeemCouponResponse
        {
            Success = true,
            Message = $"Cupom enviado pra {client.Name}!",
            UserCoupon = new UserCouponDto
            {
                Id = userCoupon.Id,
                UserId = userCoupon.UserId,
                CouponId = userCoupon.CouponId,
                UniqueCode = userCoupon.UniqueCode,
                Status = userCoupon.Status,
                UsedAt = userCoupon.UsedAt,
                CreatedAt = userCoupon.CreatedAt,
                Coupon = await MapToDtoAsync(coupon, cancellationToken)
            }
        };
    }

    public async Task<CouponDto> CreateCouponAsync(CouponDto dto, CancellationToken cancellationToken = default)
    {
        var coupon = new Coupon(
            dto.Title, 
            dto.Description, 
            dto.RulesText ?? "", 
            dto.DiscountType, 
            dto.DiscountValue, 
            dto.CodePrefix, 
            dto.ColorTheme, 
            dto.TargetBarberId,
            dto.TotalLimit,
            dto.TargetServiceId
        );

        await couponRepo.AddAsync(coupon, cancellationToken);
        await couponRepo.SaveChangesAsync(cancellationToken);
        return await MapToDtoAsync(coupon, cancellationToken);
    }

    private static string GenerateRandomHash(int length)
    {
        const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        var random = new Random();
        return new string(Enumerable.Repeat(chars, length)
            .Select(s => s[random.Next(s.Length)]).ToArray());
    }

    private async Task<CouponDto> MapToDtoAsync(Coupon coupon, CancellationToken ct)
    {
        if (coupon == null) return null!;
        string? targetBarberName = null;
        if (coupon.TargetBarberId.HasValue)
        {
            var barber = await barberRepo.GetByIdAsync(coupon.TargetBarberId.Value, ct);
            targetBarberName = barber?.ShopName;
        }
        string? targetServiceName = null;
        if (coupon.TargetServiceId.HasValue)
        {
            var service = await serviceRepo.GetByIdAsync(coupon.TargetServiceId.Value, ct);
            targetServiceName = service?.Name;
        }
        return new CouponDto
        {
            Id = coupon.Id,
            Title = coupon.Title,
            Description = coupon.Description,
            RulesText = coupon.RulesText,
            DiscountType = coupon.DiscountType,
            DiscountValue = coupon.DiscountValue,
            CodePrefix = coupon.CodePrefix,
            ColorTheme = coupon.ColorTheme,
            TargetBarberId = coupon.TargetBarberId,
            TargetBarberName = targetBarberName,
            TargetServiceId = coupon.TargetServiceId,
            TargetServiceName = targetServiceName,
            IsActive = coupon.IsActive,
            TotalLimit = coupon.TotalLimit
        };
    }
}
