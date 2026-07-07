using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BarbersController(IBarberRepository barberRepo, IFileStorageService fileStorage) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<BarberSummaryDto>>> Search(
        [FromQuery] string? q,
        [FromQuery] decimal? minRating,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        var barbers = await barberRepo.SearchAsync(q, minRating, page, pageSize, ct);
        var result = barbers.Select(MapToSummary);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<BarberProfileDto>> GetById(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetWithDetailsAsync(id, ct);
        if (barber == null) return NotFound();
        return Ok(MapToDto(barber));
    }

    [HttpPut("profile")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateBarberProfileDto dto, CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        barber.UpdateProfile(dto.ShopName, dto.BarberName, dto.WhatsApp,
            dto.Description, dto.Specialties, dto.Address, dto.City,
            dto.Neighborhood, dto.State, null,
            dto.AcceptsPix, dto.AcceptsCard, dto.AcceptsCash, dto.PixKey);
        barberRepo.Update(barber);
        await barberRepo.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("{id:guid}/availability")]
    public async Task<ActionResult<IEnumerable<AvailabilityDto>>> GetAvailability(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetWithDetailsAsync(id, ct);
        if (barber == null) return NotFound();
        return Ok(barber.Availabilities.Select(a => new AvailabilityDto(
            a.Id, a.DayOfWeek.ToString(), a.StartTime.ToString(@"hh\:mm"),
            a.EndTime.ToString(@"hh\:mm"), a.SlotIntervalMinutes, a.IsWorking)));
    }

    [HttpPost("banner")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<string>> UploadBanner(IFormFile file, CancellationToken ct)
    {
        if (file.Length == 0) return BadRequest("Arquivo inválido.");
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        using var stream = file.OpenReadStream();
        var url = await fileStorage.UploadAsync(stream, file.FileName, $"banners/{userId}", ct);
        return Ok(new { url });
    }

    [HttpGet("{id:guid}/services")]
    public async Task<ActionResult<IEnumerable<ServiceDto>>> GetServices(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetWithDetailsAsync(id, ct);
        if (barber == null) return NotFound();
        return Ok(barber.Services.Where(s => s.IsActive).Select(s =>
            new ServiceDto(s.Id, s.Name, s.Description, s.Price, s.DurationMinutes, s.ImageUrl)));
    }

    [HttpGet("{id:guid}/reviews")]
    public async Task<ActionResult<IEnumerable<ReviewDto>>> GetReviews(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetWithDetailsAsync(id, ct);
        if (barber == null) return NotFound();
        return Ok(barber.Reviews.Select(r => new ReviewDto(
            r.Id, r.AppointmentId, r.ClientProfile?.User?.Name ?? "", r.ClientProfile?.User?.ProfilePhotoUrl,
            r.Rating, r.Comment, r.CreatedAt)));
    }

    [HttpGet("me")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<BarberProfileDto>> GetMe(CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetWithDetailsAsync(userId, ct);
        // tenta por userId se não achou por id direto
        barber ??= await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();
        // recarrega com detalhes se necessário
        var full = await barberRepo.GetWithDetailsAsync(barber.Id, ct);
        return Ok(MapToDto(full!));
    }

    [HttpPost("photos")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<BarberPhotoDto>> UploadPhoto(IFormFile file, [FromQuery] string? description,
        [FromServices] AppDbContext db, CancellationToken ct)
    {
        if (file.Length == 0) return BadRequest("Arquivo inválido.");
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        using var stream = file.OpenReadStream();
        var url = await fileStorage.UploadAsync(stream, file.FileName, $"photos/{barber.Id}", ct);
        var photo = BarberPhoto.Create(barber.Id, url, description);
        db.BarberPhotos.Add(photo);
        await db.SaveChangesAsync(ct);
        return Ok(new BarberPhotoDto(photo.Id, photo.Url, photo.Description, photo.IsPortfolio));
    }

    [HttpDelete("photos/{photoId:guid}")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> DeletePhoto(Guid photoId, [FromServices] BarberShop.Infrastructure.Data.AppDbContext db, CancellationToken ct)
    {
        var photo = await db.BarberPhotos.FindAsync([photoId], ct);
        if (photo == null) return NotFound();
        photo.Deactivate();
        db.BarberPhotos.Update(photo);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("my-clients")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> GetMyClients(
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromServices] AppDbContext db = null!,
        CancellationToken ct = default)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        var query = db.Appointments
            .Where(a => a.BarberProfileId == barber.Id)
            .Select(a => a.ClientProfileId)
            .Distinct()
            .Join(db.ClientProfiles.Include(cp => cp.User),
                cpId => cpId,
                cp => cp.Id,
                (_, cp) => cp)
            .Where(cp => cp.User != null);

        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(cp => cp.User!.Name.ToLower().Contains(search.ToLower()) ||
                                      cp.User!.Email.ToLower().Contains(search.ToLower()));

        var total = await query.CountAsync(ct);
        var clients = await query.OrderBy(cp => cp.User!.Name)
            .Skip((page - 1) * 20).Take(20)
            .ToListAsync(ct);

        var clientProfileIds = clients.Select(cp => cp.Id).ToList();
        var stats = await db.Appointments
            .Where(a => a.BarberProfileId == barber.Id && clientProfileIds.Contains(a.ClientProfileId))
            .GroupBy(a => a.ClientProfileId)
            .Select(g => new {
                ClientProfileId = g.Key,
                Total = g.Count(),
                LastVisit = g.Max(a => a.ScheduledAt),
            })
            .ToListAsync(ct);

        var statsMap = stats.ToDictionary(x => x.ClientProfileId);

        return Ok(new {
            total,
            page,
            pages = (int)Math.Ceiling(total / 20.0),
            data = clients.Select(cp => {
                statsMap.TryGetValue(cp.Id, out var s);
                return new {
                    id = cp.UserId,
                    name = cp.User!.Name,
                    email = cp.User.Email,
                    phone = cp.User.Phone,
                    profilePhotoUrl = cp.User.ProfilePhotoUrl,
                    appointmentCount = s?.Total ?? 0,
                    lastVisit = s?.LastVisit,
                };
            })
        });
    }

    [HttpGet("{id:guid}/whatsapp")]
    public async Task<ActionResult<string>> GetWhatsAppLink(Guid id,
        [FromQuery] string? message, [FromServices] IWhatsAppService whatsApp, CancellationToken ct)
    {
        var barber = await barberRepo.GetWithDetailsAsync(id, ct);
        if (barber == null) return NotFound();
        var defaultMsg = message ?? $"Olá {barber.BarberName}, gostaria de agendar um horário!";
        return Ok(new { link = whatsApp.GetWhatsAppLink(barber.WhatsApp, defaultMsg) });
    }

    private static BarberSummaryDto MapToSummary(BarberProfile b) => new(
        b.Id, b.ShopName, b.BarberName, b.City, b.Neighborhood,
        b.BannerUrl, b.User?.ProfilePhotoUrl, b.AverageRating, b.TotalReviews,
        b.Services.Any() ? b.Services.Min(s => s.Price) : null,
        b.Specialties, null);

    private static BarberProfileDto MapToDto(BarberProfile b) => new(
        b.Id, b.UserId, b.ShopName, b.BarberName, b.WhatsApp,
        b.Description, b.Specialties, b.Address, b.City, b.Neighborhood, b.State,
        b.Latitude, b.Longitude, b.BannerUrl, b.User?.ProfilePhotoUrl,
        b.AverageRating, b.TotalReviews, b.IsVerified,
        b.AcceptsPix, b.AcceptsCard, b.AcceptsCash, b.PixKey,
        b.Services.Where(s => s.IsActive).Select(s => new ServiceDto(s.Id, s.Name, s.Description, s.Price, s.DurationMinutes, s.ImageUrl)).ToList(),
        b.Photos.Where(p => p.IsActive).Select(p => new BarberPhotoDto(p.Id, p.Url, p.Description, p.IsPortfolio)).ToList());
}
