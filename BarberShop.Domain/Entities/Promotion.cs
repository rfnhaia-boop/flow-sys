using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class Promotion : BaseEntity
{
    public string Title { get; private set; } = string.Empty;
    public string Subtitle { get; private set; } = string.Empty;
    public string ImageUrl { get; private set; } = string.Empty;
    public string ColorGradient { get; private set; } = "from-blue-600/80 to-cyan-500/80";
    public string? Category { get; private set; }
    public int DiscountPercent { get; private set; }
    public DateTime StartDate { get; private set; }
    public DateTime EndDate { get; private set; }
    public int SortOrder { get; private set; }

    public ICollection<BarberPromotion> BarberPromotions { get; private set; } = [];

    private Promotion() { }

    public Promotion(string title, string subtitle, string imageUrl, string colorGradient, string? category, int discountPercent, DateTime startDate, DateTime endDate, int sortOrder)
    {
        Title = title;
        Subtitle = subtitle;
        ImageUrl = imageUrl;
        ColorGradient = colorGradient;
        Category = category;
        DiscountPercent = discountPercent;
        StartDate = startDate;
        EndDate = endDate;
        SortOrder = sortOrder;
    }

    public void Update(string title, string subtitle, string imageUrl, string colorGradient, string? category, int discountPercent, DateTime startDate, DateTime endDate, int sortOrder, bool isActive)
    {
        Title = title;
        Subtitle = subtitle;
        ImageUrl = imageUrl;
        ColorGradient = colorGradient;
        Category = category;
        DiscountPercent = discountPercent;
        StartDate = startDate;
        EndDate = endDate;
        SortOrder = sortOrder;
        IsActive = isActive;
        SetUpdated();
    }
}
