using BarberShop.Domain.Common;

namespace BarberShop.Domain.Entities;

public class StoreInfo : BaseEntity
{
    public string StoreName { get; private set; } = "BarberShop Loja";
    public string? Description { get; private set; }
    public string? BannerUrl { get; private set; }
    public string? PromoBannerText { get; private set; }
    public string? PromoLinkUrl { get; private set; }
    public string? ContactEmail { get; private set; }
    public string? ContactWhatsApp { get; private set; }
    public string? InstagramUrl { get; private set; }
    public bool PromoActive { get; private set; }

    protected StoreInfo() { }

    public static StoreInfo Create() => new();

    public void Update(string storeName, string? description, string? bannerUrl,
        string? promoBannerText, string? promoLinkUrl,
        string? contactEmail, string? contactWhatsApp, string? instagramUrl, bool promoActive)
    {
        StoreName = storeName;
        Description = description;
        if (bannerUrl != null) BannerUrl = bannerUrl;
        PromoBannerText = promoBannerText;
        PromoLinkUrl = promoLinkUrl;
        ContactEmail = contactEmail;
        ContactWhatsApp = contactWhatsApp;
        InstagramUrl = instagramUrl;
        PromoActive = promoActive;
        SetUpdated();
    }
}
