using BarberShop.Domain.Entities;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PromotionsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetActive(CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var promos = await db.Promotions
            .Where(p => p.IsActive && p.StartDate <= now && p.EndDate >= now)
            .OrderBy(p => p.SortOrder)
            .Select(p => new
            {
                p.Id,
                p.Title,
                p.Subtitle,
                p.ImageUrl,
                p.ColorGradient,
                p.Category,
                p.DiscountPercent,
                p.StartDate,
                p.EndDate,
                BarberCount = p.BarberPromotions.Count
            })
            .ToListAsync(ct);
        return Ok(promos);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct)
    {
        var promo = await db.Promotions
            .Where(p => p.Id == id)
            .Select(p => new
            {
                p.Id,
                p.Title,
                p.Subtitle,
                p.ImageUrl,
                p.ColorGradient,
                p.Category,
                p.DiscountPercent,
                p.StartDate,
                p.EndDate,
                Barbers = p.BarberPromotions.Select(bp => new
                {
                    bp.BarberProfile.Id,
                    bp.BarberProfile.ShopName,
                    bp.BarberProfile.BarberName,
                    bp.BarberProfile.City,
                    bp.BarberProfile.Neighborhood,
                    bp.BarberProfile.LogoUrl,
                    bp.BarberProfile.AverageRating,
                    bp.BarberProfile.TotalReviews,
                    bp.BarberProfile.Specialties
                }).ToList()
            })
            .FirstOrDefaultAsync(ct);

        if (promo is null) return NotFound();
        return Ok(promo);
    }

    [HttpGet("{id:guid}/barbers")]
    public async Task<IActionResult> GetBarbers(Guid id, CancellationToken ct)
    {
        var barbers = await db.BarberPromotions
            .Where(bp => bp.PromotionId == id)
            .Select(bp => new
            {
                bp.BarberProfile.Id,
                bp.BarberProfile.ShopName,
                bp.BarberProfile.BarberName,
                bp.BarberProfile.City,
                bp.BarberProfile.Neighborhood,
                bp.BarberProfile.LogoUrl,
                bp.BarberProfile.AverageRating,
                bp.BarberProfile.TotalReviews,
                bp.BarberProfile.Specialties
            })
            .ToListAsync(ct);
        return Ok(barbers);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreatePromotionDto dto, CancellationToken ct)
    {
        var promo = new Promotion(dto.Title, dto.Subtitle, dto.ImageUrl, dto.ColorGradient, dto.Category, dto.DiscountPercent, dto.StartDate, dto.EndDate, dto.SortOrder);
        db.Promotions.Add(promo);
        await db.SaveChangesAsync(ct);
        return Ok(new { promo.Id });
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("{id:guid}/barbers/{barberId:guid}")]
    public async Task<IActionResult> AddBarber(Guid id, Guid barberId, CancellationToken ct)
    {
        var exists = await db.BarberPromotions.AnyAsync(bp => bp.PromotionId == id && bp.BarberProfileId == barberId, ct);
        if (exists) return Conflict("Barber already in this promotion");

        db.BarberPromotions.Add(new BarberPromotion(barberId, id));
        await db.SaveChangesAsync(ct);
        return Ok();
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:guid}/barbers/{barberId:guid}")]
    public async Task<IActionResult> RemoveBarber(Guid id, Guid barberId, CancellationToken ct)
    {
        var bp = await db.BarberPromotions.FirstOrDefaultAsync(x => x.PromotionId == id && x.BarberProfileId == barberId, ct);
        if (bp is null) return NotFound();

        db.BarberPromotions.Remove(bp);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
}

public record CreatePromotionDto(
    string Title,
    string Subtitle,
    string ImageUrl,
    string ColorGradient,
    string? Category,
    int DiscountPercent,
    DateTime StartDate,
    DateTime EndDate,
    int SortOrder
);
