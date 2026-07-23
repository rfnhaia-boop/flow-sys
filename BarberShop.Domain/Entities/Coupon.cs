using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class Coupon : BaseEntity
{
    public string Title { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public string RulesText { get; private set; } = string.Empty;
    public DiscountType DiscountType { get; private set; }
    public decimal DiscountValue { get; private set; }
    public string CodePrefix { get; private set; } = string.Empty;
    public string ColorTheme { get; private set; } = "orange";
    
    // Optional, if the coupon is linked to a specific barber
    public Guid? TargetBarberId { get; private set; }
    public BarberProfile? TargetBarber { get; private set; }

    public bool IsActive { get; private set; }
    public int? TotalLimit { get; private set; }
    
    public ICollection<UserCoupon> UserCoupons { get; private set; } = [];

    private Coupon() { } // EF Core

    public Coupon(string title, string description, string rulesText, DiscountType discountType, decimal discountValue, string codePrefix, string colorTheme, Guid? targetBarberId, int? totalLimit)
    {
        Title = title;
        Description = description;
        RulesText = rulesText;
        DiscountType = discountType;
        DiscountValue = discountValue;
        CodePrefix = codePrefix;
        ColorTheme = colorTheme;
        TargetBarberId = targetBarberId;
        TotalLimit = totalLimit;
        IsActive = true;
    }

    public void Update(string title, string description, string rulesText, DiscountType discountType, decimal discountValue, string codePrefix, string colorTheme, Guid? targetBarberId, int? totalLimit, bool isActive)
    {
        Title = title;
        Description = description;
        RulesText = rulesText;
        DiscountType = discountType;
        DiscountValue = discountValue;
        CodePrefix = codePrefix;
        ColorTheme = colorTheme;
        TargetBarberId = targetBarberId;
        TotalLimit = totalLimit;
        IsActive = isActive;
        UpdatedAt = DateTime.UtcNow;
    }
}
