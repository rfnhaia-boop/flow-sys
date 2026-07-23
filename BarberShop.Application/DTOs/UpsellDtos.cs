namespace BarberShop.Application.DTOs;

public record UpsellDto(
    Guid Id,
    string ItemType,
    Guid? ProductId,
    Guid? ServiceId,
    string Name,
    string? Description,
    string? ImageUrl,
    decimal OriginalPrice,
    decimal DiscountPercent,
    decimal FinalPrice,
    int SortOrder
);

public record CreateUpsellDto(
    string ItemType,
    Guid ItemId,
    decimal DiscountPercent,
    int SortOrder = 0
);

public record UpdateUpsellDto(
    decimal DiscountPercent,
    int SortOrder = 0
);
