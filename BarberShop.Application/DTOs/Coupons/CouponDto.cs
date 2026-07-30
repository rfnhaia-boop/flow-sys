using BarberShop.Domain.Enums;

namespace BarberShop.Application.DTOs.Coupons;

public class CouponDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string RulesText { get; set; } = string.Empty;
    public DiscountType DiscountType { get; set; }
    public decimal DiscountValue { get; set; }
    public string CodePrefix { get; set; } = string.Empty;
    public string ColorTheme { get; set; } = string.Empty;
    public Guid? TargetBarberId { get; set; }
    public string? TargetBarberName { get; set; }
    public Guid? TargetServiceId { get; set; }
    public string? TargetServiceName { get; set; }
    public bool IsActive { get; set; }
    public int? TotalLimit { get; set; }
}
