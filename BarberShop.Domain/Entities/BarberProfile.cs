using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class BarberProfile : BaseEntity
{
    public Guid UserId { get; private set; }
    public string ShopName { get; private set; } = string.Empty;
    public string BarberName { get; private set; } = string.Empty;
    public string WhatsApp { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public string? Specialties { get; private set; }
    public string? Address { get; private set; }
    public string? City { get; private set; }
    public string? Neighborhood { get; private set; }
    public string? State { get; private set; }
    public double? Latitude { get; private set; }
    public double? Longitude { get; private set; }
    public string? BannerUrl { get; private set; }
    public string? LogoUrl { get; private set; }
    public string? AccentColor { get; private set; } = "#c8a55a";
    public string CatalogStyle { get; private set; } = "neon";
    public bool AcceptsPix { get; private set; } = true;
    public bool AcceptsCard { get; private set; } = true;
    public bool AcceptsCash { get; private set; } = true;
    public string? PixKey { get; private set; }
    public decimal AverageRating { get; private set; }
    public int TotalReviews { get; private set; }
    public bool IsVerified { get; private set; }
    public decimal CommissionPercent { get; private set; } = 10m;
    public bool StoreEnabled { get; private set; } = false;
    public string? FidelixUrl { get; private set; }
    public decimal MonthlyGoal { get; private set; }

    // Wizard obrigatório de configuração inicial (6 blocos): sem isso concluído a barbearia
    // não pode abrir operação — decide de propósito se atende sozinha ou tem equipe, em vez de
    // o sistema assumir isso silenciosamente pela ausência de Professional cadastrado.
    public DateTime? OnboardingCompletedAt { get; private set; }
    public bool IsSoloOperation { get; private set; }

    // Se ligado, qualquer Professional vinculado pode abrir/fechar a jornada
    // operacional do dia sozinho — sem isso, só Barber/Receptionist podem.
    public bool AllowProfessionalsToOpenOperation { get; private set; }

    public User User { get; private set; } = null!;
    public ICollection<Service> Services { get; private set; } = [];
    public ICollection<Appointment> Appointments { get; private set; } = [];
    public ICollection<Post> Posts { get; private set; } = [];
    public ICollection<Review> Reviews { get; private set; } = [];
    public ICollection<Availability> Availabilities { get; private set; } = [];
    public ICollection<BarberPhoto> Photos { get; private set; } = [];
    public ICollection<Favorite> Favorites { get; private set; } = [];
    public BarberSubscription? Subscription { get; private set; }
    public ICollection<BarberCommission> Commissions { get; private set; } = [];

    protected BarberProfile() { }

    public static BarberProfile Create(Guid userId, string shopName, string barberName, string whatsApp)
    {
        return new BarberProfile
        {
            UserId = userId,
            ShopName = shopName,
            BarberName = barberName,
            WhatsApp = whatsApp
        };
    }

    public void UpdateProfile(string shopName, string barberName, string whatsApp,
        string? description, string? specialties, string? address, string? city,
        string? neighborhood, string? state, string? bannerUrl,
        bool acceptsPix = true, bool acceptsCard = true, bool acceptsCash = true, string? pixKey = null,
        string? accentColor = null, string? catalogStyle = null)
    {
        ShopName = shopName;
        BarberName = barberName;
        WhatsApp = whatsApp;
        Description = description;
        Specialties = specialties;
        Address = address;
        City = city;
        Neighborhood = neighborhood;
        State = state;
        if (bannerUrl != null) BannerUrl = bannerUrl;
        AcceptsPix = acceptsPix;
        AcceptsCard = acceptsCard;
        AcceptsCash = acceptsCash;
        PixKey = pixKey;
        AccentColor = accentColor ?? "#c8a55a";
        if (catalogStyle != null) CatalogStyle = catalogStyle;
        SetUpdated();
    }

    public void UpdateStore(bool storeEnabled, decimal commissionPercent)
    {
        StoreEnabled = storeEnabled;
        CommissionPercent = Math.Clamp(commissionPercent, 0, 50);
        SetUpdated();
    }

    public void SetLogoUrl(string url)
    {
        LogoUrl = url;
        SetUpdated();
    }

    public void SetBannerUrl(string url)
    {
        BannerUrl = url;
        SetUpdated();
    }

    public void SetMonthlyGoal(decimal amount)
    {
        if (amount < 0) throw new ArgumentOutOfRangeException(nameof(amount), "A meta não pode ser negativa.");
        MonthlyGoal = amount;
        SetUpdated();
    }

    public void SetFidelixUrl(string? fidelixUrl)
    {
        FidelixUrl = string.IsNullOrWhiteSpace(fidelixUrl) ? null : fidelixUrl.Trim();
        SetUpdated();
    }

    public void SetLocation(double latitude, double longitude)
    {
        Latitude = latitude;
        Longitude = longitude;
        SetUpdated();
    }

    public void UpdateRating(decimal averageRating, int totalReviews)
    {
        AverageRating = averageRating;
        TotalReviews = totalReviews;
        SetUpdated();
    }

    public void CompleteOnboarding(bool isSoloOperation)
    {
        IsSoloOperation = isSoloOperation;
        OnboardingCompletedAt = DateTime.UtcNow;
        SetUpdated();
    }

    public void SetAllowProfessionalsToOpenOperation(bool allow)
    {
        AllowProfessionalsToOpenOperation = allow;
        SetUpdated();
    }
}
