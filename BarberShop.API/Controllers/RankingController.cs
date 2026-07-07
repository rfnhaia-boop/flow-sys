using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RankingController(AppDbContext db, IBarberRepository barberRepo) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetRanking(
        [FromQuery] string? city,
        [FromQuery] int top = 20,
        CancellationToken ct = default)
    {
        var query = db.BarberProfiles
            .Include(b => b.User)
            .Include(b => b.Services.Where(s => s.IsActive))
            .Where(b => b.IsActive && b.TotalReviews > 0);

        if (!string.IsNullOrWhiteSpace(city))
            query = query.Where(b => b.City != null && b.City.ToLower().Contains(city.ToLower()));

        var barbers = await query.ToListAsync(ct);
        barbers = barbers
            .OrderByDescending(b => b.AverageRating)
            .ThenByDescending(b => b.TotalReviews)
            .Take(top)
            .ToList();

        var result = barbers.Select((b, i) => new
        {
            position = i + 1,
            id = b.Id,
            shopName = b.ShopName,
            barberName = b.BarberName,
            city = b.City,
            neighborhood = b.Neighborhood,
            profilePhotoUrl = b.User?.ProfilePhotoUrl,
            bannerUrl = b.BannerUrl,
            averageRating = b.AverageRating,
            totalReviews = b.TotalReviews,
            minPrice = b.Services.Any() ? b.Services.Min(s => s.Price) : (decimal?)null,
            specialties = b.Specialties,
            isVerified = b.IsVerified,
        });

        return Ok(result);
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats(CancellationToken ct = default)
    {
        var totalBarbers = await db.BarberProfiles.CountAsync(b => b.IsActive, ct);
        var totalClients = await db.ClientProfiles.CountAsync(ct);
        var totalAppointments = await db.Appointments.CountAsync(ct);
        var totalReviews = await db.Reviews.CountAsync(ct);
        var avgRating = await db.BarberProfiles
            .Where(b => b.IsActive && b.TotalReviews > 0)
            .AverageAsync(b => (double?)b.AverageRating, ct) ?? 0;

        return Ok(new { totalBarbers, totalClients, totalAppointments, totalReviews, avgRating });
    }
}
