using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Application.OperationalJourneys;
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
public class BarbersController(IBarberRepository barberRepo, IFileStorageService fileStorage, IGeocodingService geocodingService) : ControllerBase
{
    private static string BuildGeocodeAddress(BarberProfile b) =>
        string.Join(", ", new[] { b.Address, b.Neighborhood, b.City, b.State, "Brasil" }.Where(s => !string.IsNullOrWhiteSpace(s)));

    private async Task<(double Latitude, double Longitude)?> TryGeocodeAsync(BarberProfile b, CancellationToken ct)
    {
        var full = BuildGeocodeAddress(b);
        var geo = await geocodingService.GeocodeAsync(full, ct);
        if (geo.HasValue) return geo;

        var fallback = string.Join(", ", new[] { b.Neighborhood, b.City, b.State, "Brasil" }.Where(s => !string.IsNullOrWhiteSpace(s)));
        if (string.IsNullOrWhiteSpace(fallback) || fallback == full) return null;
        return await geocodingService.GeocodeAsync(fallback, ct);
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<BarberSummaryDto>>> Search(
        [FromQuery] string? q,
        [FromQuery] decimal? minRating,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] double? lat = null,
        [FromQuery] double? lng = null,
        CancellationToken ct = default)
    {
        var barbers = await barberRepo.SearchAsync(q, minRating, page, pageSize, lat, lng, ct);
        var result = barbers.Select(b => MapToSummary(b, lat, lng));
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<BarberProfileDto>> GetById(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetWithDetailsAsync(id, ct);
        if (barber == null) return NotFound();

        if (barber.Latitude == null && barber.Longitude == null && !string.IsNullOrWhiteSpace(barber.Address))
        {
            var geo = await TryGeocodeAsync(barber, ct);
            if (geo.HasValue)
            {
                barber.SetLocation(geo.Value.Latitude, geo.Value.Longitude);
                barberRepo.Update(barber);
                await barberRepo.SaveChangesAsync(ct);
            }
        }

        return Ok(MapToDto(barber));
    }

    [HttpPut("goal")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> SetGoal([FromBody] SetBarberGoalDto dto, CancellationToken ct)
    {
        if (dto.Amount is < 0 or > 1_000_000)
            return BadRequest("A meta mensal deve estar entre R$ 0 e R$ 1.000.000.");

        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        barber.SetMonthlyGoal(dto.Amount);
        barberRepo.Update(barber);
        await barberRepo.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("allow-professionals-to-open-operation")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> GetAllowProfessionalsToOpenOperation(CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();
        return Ok(new { allow = barber.AllowProfessionalsToOpenOperation });
    }

    [HttpPut("allow-professionals-to-open-operation")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> SetAllowProfessionalsToOpenOperation([FromBody] SetAllowProfessionalsToOpenOperationDto dto, CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        barber.SetAllowProfessionalsToOpenOperation(dto.Allow);
        barberRepo.Update(barber);
        await barberRepo.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPut("profile")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateBarberProfileDto dto, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(dto.FidelixUrl) &&
            (!Uri.TryCreate(dto.FidelixUrl, UriKind.Absolute, out var fidelixUri) ||
             (fidelixUri.Scheme != Uri.UriSchemeHttps && fidelixUri.Scheme != Uri.UriSchemeHttp)))
            return BadRequest("O link do Fidelix deve começar com http:// ou https://.");

        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        barber.UpdateProfile(dto.ShopName, dto.BarberName, dto.WhatsApp,
            dto.Description, dto.Specialties, dto.Address, dto.City,
            dto.Neighborhood, dto.State, null,
            dto.AcceptsPix, dto.AcceptsCard, dto.AcceptsCash, dto.PixKey,
            dto.AccentColor, dto.CatalogStyle);
        barber.SetFidelixUrl(dto.FidelixUrl);

        if (dto.Latitude.HasValue && dto.Longitude.HasValue)
        {
            barber.SetLocation(dto.Latitude.Value, dto.Longitude.Value);
        }
        else if (!string.IsNullOrWhiteSpace(dto.Address))
        {
            var geo = await TryGeocodeAsync(barber, ct);
            if (geo.HasValue) barber.SetLocation(geo.Value.Latitude, geo.Value.Longitude);
        }

        barberRepo.Update(barber);
        await barberRepo.SaveChangesAsync(ct);
        return NoContent();
    }

    // Endpoint legado (Entrega 2 congelada, sem chamador ativo no frontend hoje — confirmado na
    // auditoria da Entrega 3). StartTime/EndTime viram um resumo (menor início / maior fim entre
    // os períodos do dia) desde que a disponibilidade passou a ser modelada em AvailabilityPeriod.
    [HttpGet("{id:guid}/availability")]
    public async Task<ActionResult<IEnumerable<AvailabilityDto>>> GetAvailability(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetWithDetailsAsync(id, ct);
        if (barber == null) return NotFound();
        return Ok(barber.Availabilities.Where(a => a.ProfessionalId == null).Select(a => new AvailabilityDto(
            a.Id, a.DayOfWeek.ToString(),
            (a.Periods.Count > 0 ? a.Periods.Min(p => p.StartTime) : TimeSpan.Zero).ToString(@"hh\:mm"),
            (a.Periods.Count > 0 ? a.Periods.Max(p => p.EndTime) : TimeSpan.Zero).ToString(@"hh\:mm"),
            a.SlotIntervalMinutes, a.IsWorking)));
    }

    [HttpPost("banner")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<string>> UploadBanner(IFormFile file, CancellationToken ct)
    {
        if (file.Length == 0) return BadRequest("Arquivo inválido.");
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        using var stream = file.OpenReadStream();
        var url = await fileStorage.UploadAsync(stream, file.FileName, $"banners/{userId}", ct);
        barber.SetBannerUrl(url);
        barberRepo.Update(barber);
        await barberRepo.SaveChangesAsync(ct);
        return Ok(new { url });
    }

    [HttpPost("logo")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<string>> UploadLogo(IFormFile file, CancellationToken ct)
    {
        if (file.Length == 0) return BadRequest("Arquivo inválido.");
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        using var stream = file.OpenReadStream();
        var url = await fileStorage.UploadAsync(stream, file.FileName, $"logos/{userId}", ct);
        barber.SetLogoUrl(url);
        barberRepo.Update(barber);
        await barberRepo.SaveChangesAsync(ct);
        return Ok(new { url });
    }

    [HttpGet("{id:guid}/services")]
    public async Task<ActionResult<IEnumerable<ServiceDto>>> GetServices(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetWithDetailsAsync(id, ct);
        if (barber == null) return NotFound();
        return Ok(barber.Services.Where(s => s.IsActive).Select(s =>
            new ServiceDto(s.Id, s.Name, s.Description, s.Price, s.DurationMinutes, s.ImageUrl, s.Category)));
    }

    [HttpGet("{id:guid}/reviews")]
    public async Task<ActionResult<IEnumerable<ReviewDto>>> GetReviews(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetWithDetailsAsync(id, ct);
        if (barber == null) return NotFound();
        return Ok(barber.Reviews.OrderByDescending(r => r.CreatedAt).Take(10).Select(r => new ReviewDto(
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
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        var photo = await db.BarberPhotos.FindAsync([photoId], ct);
        if (photo == null) return NotFound();
        if (photo.BarberProfileId != barber.Id) return Forbid();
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

        // Cliente entra na lista se já teve agendamento com esse barbeiro OU se foi
        // cadastrado manualmente por ele (aba "Adicionar") — antes só a primeira condição
        // valia, então um cliente recém-cadastrado sem agendamento nunca aparecia.
        var clientIdsWithAppointment = db.Appointments
            .Where(a => a.BarberProfileId == barber.Id)
            .Select(a => a.ClientProfileId)
            .Distinct();

        var query = db.ClientProfiles
            .Include(cp => cp.User)
            .Where(cp => cp.User != null &&
                (clientIdsWithAppointment.Contains(cp.Id) || cp.AddedByBarberProfileId == barber.Id));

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

    [HttpGet("onboarding-status")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<OnboardingStatusDto>> GetOnboardingStatus(CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();
        return Ok(new OnboardingStatusDto(barber.OnboardingCompletedAt != null, barber.IsSoloOperation));
    }

    [HttpPost("onboarding/complete")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<OnboardingStatusDto>> CompleteOnboarding(
        [FromBody] CompleteOnboardingDto dto, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        var hasActiveProfessional = await db.Professionals
            .AnyAsync(professional => professional.BarberProfileId == barber.Id && professional.IsActive, ct);
        var readinessErrors = OperationalReadinessValidator.Validate(barber, dto.IsSoloOperation, hasActiveProfessional);
        if (readinessErrors.Count > 0)
            return BadRequest(new { message = "A configuração da barbearia está incompleta.", errors = readinessErrors });

        barber.CompleteOnboarding(dto.IsSoloOperation);
        barberRepo.Update(barber);
        await barberRepo.SaveChangesAsync(ct);

        return Ok(new OnboardingStatusDto(true, barber.IsSoloOperation));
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

    private static BarberSummaryDto MapToSummary(BarberProfile b, double? lat = null, double? lng = null) => new(
        b.Id, b.ShopName, b.BarberName, b.City, b.Neighborhood,
        b.BannerUrl, b.User?.ProfilePhotoUrl, b.AverageRating, b.TotalReviews,
        b.Services.Any() ? b.Services.Min(s => s.Price) : null,
        b.Specialties,
        lat.HasValue && lng.HasValue && b.Latitude.HasValue && b.Longitude.HasValue
            ? Math.Round(BarberShop.Application.Common.GeoUtils.HaversineKm(lat.Value, lng.Value, b.Latitude.Value, b.Longitude.Value), 1)
            : null);

    private static BarberProfileDto MapToDto(BarberProfile b) => new(
        b.Id, b.UserId, b.ShopName, b.BarberName, b.WhatsApp,
        b.Description, b.Specialties, b.Address, b.City, b.Neighborhood, b.State,
        b.Latitude, b.Longitude, b.BannerUrl, b.LogoUrl, b.User?.ProfilePhotoUrl,
        b.AverageRating, b.TotalReviews, b.IsVerified,
        b.AcceptsPix, b.AcceptsCard, b.AcceptsCash, b.PixKey, b.AccentColor, b.CatalogStyle, b.FidelixUrl, b.MonthlyGoal,
        b.Services.Where(s => s.IsActive).Select(s => new ServiceDto(s.Id, s.Name, s.Description, s.Price, s.DurationMinutes, s.ImageUrl, s.Category)).ToList(),
        b.Photos.Where(p => p.IsActive).Select(p => new BarberPhotoDto(p.Id, p.Url, p.Description, p.IsPortfolio)).ToList());

    [HttpPost("clients")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> AddClient(
        [FromBody] AddClientRequest request,
        [FromServices] BarberShop.Infrastructure.Data.AppDbContext db,
        [FromServices] BarberShop.Application.Interfaces.IAuthService auth,
        CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound();

        var email = request.Email.ToLowerInvariant();
        var existing = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.AnyAsync(db.Users, u => u.Email == email, ct);
        if (existing) return BadRequest(new { message = "Email já cadastrado." });

        var passwordHash = auth.HashPassword(Guid.NewGuid().ToString());
        var user = BarberShop.Domain.Entities.User.CreateClient(request.Name, email, passwordHash, request.Phone ?? "");
        user.ClientProfile!.AssignAddedByBarber(barber.Id);

        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        return Ok(new { message = "Cliente adicionado com sucesso." });
    }
}

public record AddClientRequest(string Name, string Email, string? Phone);
