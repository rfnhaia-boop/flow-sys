using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ProfessionalsController(IBarberRepository barberRepo, IFileStorageService fileStorage, IUserRepository userRepo, IAuthService authService) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet("my")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<IEnumerable<ProfessionalDto>>> GetMine(
        [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        var professionals = await db.Set<Professional>()
            .Where(p => p.BarberProfileId == barber.Id && p.IsActive)
            .OrderBy(p => p.Name)
            .ToListAsync(ct);

        return Ok(professionals.Select(MapToDto));
    }

    [HttpGet("financial-summary")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> GetFinancialSummary([FromQuery] DateTime from, [FromQuery] DateTime to, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var fromUtc = DateTime.SpecifyKind(from, DateTimeKind.Utc);
        var toUtc = DateTime.SpecifyKind(to, DateTimeKind.Utc);

        var completed = await db.Appointments
            .Include(a => a.Professional)
            .Where(a => a.BarberProfileId == barber.Id && a.Status == AppointmentStatus.Completed
                && a.ProfessionalId != null && a.ScheduledAt >= fromUtc && a.ScheduledAt <= toUtc)
            .OrderByDescending(a => a.ScheduledAt)
            .ToListAsync(ct);

        var byDay = completed
            .GroupBy(a => a.ScheduledAt.Date)
            .Select(g => new
            {
                date = g.Key.ToString("yyyy-MM-dd"),
                shopAmount = g.Sum(a => a.ShopAmount ?? 0),
                professionalAmount = g.Sum(a => a.ProfessionalAmount ?? 0),
                count = g.Count(),
            })
            .OrderBy(x => x.date)
            .ToList();

        var byProfessional = completed
            .GroupBy(a => new { a.ProfessionalId, Name = a.Professional?.Name ?? "Profissional", Goal = a.Professional?.MonthlyGoal ?? 0 })
            .Select(g => new
            {
                professionalId = g.Key.ProfessionalId,
                professionalName = g.Key.Name,
                monthlyGoal = g.Key.Goal,
                count = g.Count(),
                serviceRevenue = g.Sum(a => (a.ShopAmount ?? 0) + (a.ProfessionalAmount ?? 0)),
                shopAmount = g.Sum(a => a.ShopAmount ?? 0),
                professionalAmount = g.Sum(a => a.ProfessionalAmount ?? 0),
            })
            .OrderByDescending(x => x.serviceRevenue)
            .ToList();

        return Ok(new
        {
            from,
            to,
            totalServiceRevenue = completed.Sum(a => (a.ShopAmount ?? 0) + (a.ProfessionalAmount ?? 0)),
            totalShopAmount = completed.Sum(a => a.ShopAmount ?? 0),
            totalProfessionalAmount = completed.Sum(a => a.ProfessionalAmount ?? 0),
            count = completed.Count,
            barberMonthlyGoal = barber.MonthlyGoal,
            byDay,
            byProfessional,
        });
    }

    [HttpGet("pending-settlements")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> GetPendingSettlements([FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var pending = await db.Appointments
            .Include(a => a.Professional)
            .Where(a => a.BarberProfileId == barber.Id && a.ProfessionalId != null
                && a.SettlementStatus == Domain.Enums.SettlementStatus.Pendente)
            .ToListAsync(ct);

        var byProfessional = pending
            .GroupBy(a => new { a.ProfessionalId, Name = a.Professional?.Name ?? "Profissional" })
            .Select(g => new
            {
                professionalId = g.Key.ProfessionalId,
                professionalName = g.Key.Name,
                count = g.Count(),
                netAmount = g.Sum(a => a.PaymentReceivedBy == PaymentReceivedBy.Professional ? -(a.ShopAmount ?? 0) : (a.ProfessionalAmount ?? 0)),
            })
            .Where(x => x.netAmount != 0)
            .OrderByDescending(x => Math.Abs(x.netAmount))
            .ToList();

        return Ok(byProfessional);
    }

    [HttpPut("{id:guid}/settle")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> Settle(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        var pending = await db.Appointments
            .Where(a => a.ProfessionalId == id && a.SettlementStatus == Domain.Enums.SettlementStatus.Pendente)
            .ToListAsync(ct);

        foreach (var a in pending) a.MarkSettled();
        await db.SaveChangesAsync(ct);

        return Ok(new { settledCount = pending.Count });
    }

    [HttpGet("{id:guid}/service-commissions")]
    [Authorize]
    public async Task<IActionResult> GetServiceCommissions(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null) return NotFound();

        Guid barberProfileId;
        if (User.IsInRole("Barber"))
        {
            var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
            if (barber == null || professional.BarberProfileId != barber.Id) return NotFound();
            barberProfileId = barber.Id;
        }
        else if (User.IsInRole("Professional"))
        {
            if (professional.UserId != UserId) return Forbid();
            barberProfileId = professional.BarberProfileId;
        }
        else return Forbid();

        var services = await db.Set<Service>()
            .Where(s => s.BarberProfileId == barberProfileId && s.IsActive)
            .OrderBy(s => s.Name)
            .ToListAsync(ct);

        var overrides = await db.Set<ProfessionalServiceCommission>()
            .Where(o => o.ProfessionalId == id)
            .ToListAsync(ct);

        return Ok(services.Select(s => new
        {
            serviceId = s.Id,
            serviceName = s.Name,
            servicePrice = s.Price,
            overridePercent = overrides.FirstOrDefault(o => o.ServiceId == s.Id)?.ServiceCommissionPercent,
        }));
    }

    [HttpPut("{id:guid}/service-commissions/{serviceId:guid}")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> SetServiceCommission(Guid id, Guid serviceId, [FromBody] SetServiceCommissionInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        var service = await db.Set<Service>().FindAsync([serviceId], ct);
        if (service == null || service.BarberProfileId != barber.Id) return NotFound();

        var existing = await db.Set<ProfessionalServiceCommission>()
            .FirstOrDefaultAsync(o => o.ProfessionalId == id && o.ServiceId == serviceId, ct);

        if (input.ServiceCommissionPercent == null)
        {
            if (existing != null) db.Set<ProfessionalServiceCommission>().Remove(existing);
        }
        else if (input.ServiceCommissionPercent is < 0 or > 100)
        {
            return BadRequest("A comissão do serviço deve estar entre 0% e 100%.");
        }
        else if (existing != null)
        {
            existing.Update(input.ServiceCommissionPercent.Value);
        }
        else
        {
            await db.Set<ProfessionalServiceCommission>().AddAsync(
                ProfessionalServiceCommission.Create(id, serviceId, input.ServiceCommissionPercent.Value), ct);
        }

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("barber/{barberProfileId:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<IEnumerable<ProfessionalDto>>> GetByBarber(
        Guid barberProfileId, [FromQuery] Guid? serviceId, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var query = db.Set<Professional>()
            .Where(p => p.BarberProfileId == barberProfileId && p.IsActive);

        // Cliente já escolheu o serviço: só entram profissionais que não desabilitaram esse
        // serviço (ausência de linha em ProfessionalDisabledServices = atende, por padrão).
        if (serviceId.HasValue)
        {
            var disabledFor = await db.Set<ProfessionalDisabledService>()
                .Where(d => d.ServiceId == serviceId.Value)
                .Select(d => d.ProfessionalId)
                .ToListAsync(ct);
            query = query.Where(p => !disabledFor.Contains(p.Id));
        }

        var professionals = await query.OrderBy(p => p.Name).ToListAsync(ct);

        return Ok(professionals.Select(MapToDto));
    }

    [HttpGet("{id:guid}/disabled-services")]
    [Authorize]
    public async Task<IActionResult> GetDisabledServices(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null) return NotFound();

        Guid barberProfileId;
        if (User.IsInRole("Barber"))
        {
            var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
            if (barber == null || professional.BarberProfileId != barber.Id) return NotFound();
            barberProfileId = barber.Id;
        }
        else if (User.IsInRole("Professional"))
        {
            if (professional.UserId != UserId) return Forbid();
            barberProfileId = professional.BarberProfileId;
        }
        else return Forbid();

        var services = await db.Set<Service>()
            .Where(s => s.BarberProfileId == barberProfileId && s.IsActive)
            .OrderBy(s => s.Name)
            .ToListAsync(ct);

        var disabled = await db.Set<ProfessionalDisabledService>()
            .Where(d => d.ProfessionalId == id)
            .Select(d => d.ServiceId)
            .ToListAsync(ct);

        return Ok(services.Select(s => new
        {
            serviceId = s.Id,
            serviceName = s.Name,
            servicePrice = s.Price,
            enabled = !disabled.Contains(s.Id),
        }));
    }

    [HttpPut("{id:guid}/disabled-services/{serviceId:guid}")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> SetServiceEnabled(Guid id, Guid serviceId, [FromBody] SetServiceEnabledInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        var service = await db.Set<Service>().FindAsync([serviceId], ct);
        if (service == null || service.BarberProfileId != barber.Id) return NotFound();

        var existing = await db.Set<ProfessionalDisabledService>()
            .FirstOrDefaultAsync(d => d.ProfessionalId == id && d.ServiceId == serviceId, ct);

        if (input.Enabled)
        {
            if (existing != null) db.Set<ProfessionalDisabledService>().Remove(existing);
        }
        else if (existing == null)
        {
            await db.Set<ProfessionalDisabledService>().AddAsync(
                ProfessionalDisabledService.Create(id, serviceId), ct);
        }

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPost]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<ProfessionalDto>> Create(
        [FromForm] CreateProfessionalInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        if (string.IsNullOrWhiteSpace(input.Name))
            return BadRequest("Nome é obrigatório.");
        if (input.ProductCommissionPercent is < 0 or > 100 || input.ServiceCommissionPercent is < 0 or > 100)
            return BadRequest("As comissões devem estar entre 0% e 100%.");

        string? photoUrl = null;
        if (input.Photo is { Length: > 0 })
        {
            using var stream = input.Photo.OpenReadStream();
            photoUrl = await fileStorage.UploadAsync(stream, input.Photo.FileName, $"professionals/{barber.Id}", ct);
        }

        var professional = Professional.Create(barber.Id, input.Name.Trim(), input.Phone, photoUrl, input.ProductCommissionPercent ?? 0, input.ServiceCommissionPercent ?? 0);
        await db.Set<Professional>().AddAsync(professional, ct);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetMine), MapToDto(professional));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> Update(
        Guid id, [FromForm] UpdateProfessionalInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        if (string.IsNullOrWhiteSpace(input.Name))
            return BadRequest("Nome é obrigatório.");
        if (input.ProductCommissionPercent is < 0 or > 100 || input.ServiceCommissionPercent is < 0 or > 100)
            return BadRequest("As comissões devem estar entre 0% e 100%.");

        string? photoUrl = null;
        if (input.Photo is { Length: > 0 })
        {
            using var stream = input.Photo.OpenReadStream();
            photoUrl = await fileStorage.UploadAsync(stream, input.Photo.FileName, $"professionals/{barber.Id}", ct);
        }

        professional.Update(input.Name.Trim(), input.Phone, photoUrl, input.ProductCommissionPercent, input.ServiceCommissionPercent);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> Delete(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        professional.Deactivate();
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("{id:guid}/access")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> GetAccess(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().Include(p => p.User).FirstOrDefaultAsync(p => p.Id == id, ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        return Ok(new { hasAccess = professional.UserId != null, email = professional.User?.Email });
    }

    [HttpPost("{id:guid}/access")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> CreateAccess(Guid id, [FromBody] CreateProfessionalAccessInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        if (professional.UserId != null) return BadRequest("Esse profissional já tem acesso criado.");

        if (string.IsNullOrWhiteSpace(input.Email) || string.IsNullOrWhiteSpace(input.Password))
            return BadRequest("E-mail e senha são obrigatórios.");

        if (input.Password.Length < 12)
            return BadRequest("A senha precisa ter pelo menos 12 caracteres.");

        if (await userRepo.EmailExistsAsync(input.Email, ct))
            return BadRequest("Esse e-mail já está em uso.");

        var user = Domain.Entities.User.CreateProfessional(professional.Name, input.Email, authService.HashPassword(input.Password), professional.Phone ?? "");
        await userRepo.AddAsync(user, ct);
        await userRepo.SaveChangesAsync(ct);

        professional.LinkUser(user.Id);
        await db.SaveChangesAsync(ct);

        return Ok(new { email = user.Email });
    }

    [HttpPost("{id:guid}/access/reset-password")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> ResetPassword(Guid id, [FromBody] ResetProfessionalPasswordInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().Include(p => p.User).FirstOrDefaultAsync(p => p.Id == id, ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        if (professional.User == null) return BadRequest("Esse profissional ainda não tem acesso criado.");

        if (string.IsNullOrWhiteSpace(input.Password) || input.Password.Length < 12)
            return BadRequest("A senha precisa ter pelo menos 12 caracteres.");

        professional.User.SetPasswordHash(authService.HashPassword(input.Password));
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    [HttpGet("{id:guid}/stats")]
    [Authorize]
    public async Task<IActionResult> GetStats(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null) return NotFound();

        if (User.IsInRole("Barber"))
        {
            var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
            if (barber == null || professional.BarberProfileId != barber.Id) return NotFound();
        }
        else if (User.IsInRole("Professional"))
        {
            if (professional.UserId != UserId) return Forbid();
        }
        else return Forbid();

        var appointments = await db.Appointments
            .Include(a => a.Service)
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.UpsellItems)
            .Where(a => a.ProfessionalId == id)
            .OrderByDescending(a => a.ScheduledAt)
            .ToListAsync(ct);

        var completed = appointments.Where(a => a.Status == AppointmentStatus.Completed).ToList();
        var pdvSalesTotal = completed
            .SelectMany(a => a.UpsellItems)
            .Where(i => i.IsPdvSale && i.ItemType == UpsellItemType.Product)
            .Sum(i => i.FinalPrice);
        var commissionEarned = pdvSalesTotal * (professional.ProductCommissionPercent / 100m);

        var serviceEarnings = completed.Sum(a => a.ProfessionalAmount ?? 0) - commissionEarned;
        var shopServiceEarnings = completed.Sum(a => a.ShopAmount ?? 0);
        var monthStart = new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var completedThisMonth = completed.Where(a => a.ScheduledAt >= monthStart).ToList();

        var upcoming = appointments
            .Where(a => a.ScheduledAt >= DateTime.UtcNow && (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed))
            .OrderBy(a => a.ScheduledAt)
            .Take(10)
            .ToList();

        decimal Revenue(IEnumerable<Appointment> list) => list.Sum(a => (a.Service?.Price ?? 0) + a.UpsellsTotal);

        return Ok(new
        {
            professionalId = professional.Id,
            professionalName = professional.Name,
            productCommissionPercent = professional.ProductCommissionPercent,
            serviceCommissionPercent = professional.ServiceCommissionPercent,
            pdvSalesTotal,
            commissionEarned,
            serviceEarnings,
            shopServiceEarnings,
            totalCompleted = completed.Count,
            completedThisMonth = completedThisMonth.Count,
            revenueTotal = Revenue(completed),
            revenueThisMonth = Revenue(completedThisMonth),
            clientsServed = completed.Select(a => a.ClientProfileId).Distinct().Count(),
            upcomingCount = upcoming.Count,
            upcoming = upcoming.Select(a => new
            {
                a.Id,
                clientName = a.ClientProfile?.User?.Name,
                serviceName = a.Service?.Name,
                a.ScheduledAt,
                status = a.Status.ToString(),
            }),
            recentCompleted = completed.Take(10).Select(a => new
            {
                a.Id,
                clientName = a.ClientProfile?.User?.Name,
                serviceName = a.Service?.Name,
                a.ScheduledAt,
                price = (a.Service?.Price ?? 0) + a.UpsellsTotal,
            }),
        });
    }

    [HttpGet("{id:guid}/earnings")]
    [Authorize]
    public async Task<IActionResult> GetEarnings(Guid id, [FromQuery] DateTime from, [FromQuery] DateTime to, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null) return NotFound();

        if (User.IsInRole("Barber"))
        {
            var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
            if (barber == null || professional.BarberProfileId != barber.Id) return NotFound();
        }
        else if (User.IsInRole("Professional"))
        {
            if (professional.UserId != UserId) return Forbid();
        }
        else return Forbid();

        var fromUtc = DateTime.SpecifyKind(from, DateTimeKind.Utc);
        var toUtc = DateTime.SpecifyKind(to, DateTimeKind.Utc);

        var completed = await db.Appointments
            .Include(a => a.Service)
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Where(a => a.ProfessionalId == id && a.Status == AppointmentStatus.Completed
                && a.ScheduledAt >= fromUtc && a.ScheduledAt <= toUtc)
            .OrderByDescending(a => a.ScheduledAt)
            .ToListAsync(ct);

        var byDay = completed
            .GroupBy(a => a.ScheduledAt.Date)
            .Select(g => new
            {
                date = g.Key.ToString("yyyy-MM-dd"),
                professionalAmount = g.Sum(a => a.ProfessionalAmount ?? 0),
                shopAmount = g.Sum(a => a.ShopAmount ?? 0),
                count = g.Count(),
            })
            .OrderBy(x => x.date)
            .ToList();

        var topClients = completed
            .GroupBy(a => a.ClientProfile?.User?.Name ?? "Cliente")
            .Select(g => new
            {
                clientName = g.Key,
                count = g.Count(),
                professionalAmount = g.Sum(a => a.ProfessionalAmount ?? 0),
            })
            .OrderByDescending(x => x.professionalAmount)
            .Take(5)
            .ToList();

        var pending = await db.Appointments
            .Where(a => a.ProfessionalId == id && a.SettlementStatus == Domain.Enums.SettlementStatus.Pendente)
            .ToListAsync(ct);
        var pendingSettlementAmount = pending.Sum(a => a.PaymentReceivedBy == PaymentReceivedBy.Professional ? -(a.ShopAmount ?? 0) : (a.ProfessionalAmount ?? 0));

        return Ok(new
        {
            from,
            to,
            totalServiceRevenue = completed.Sum(a => (a.ShopAmount ?? 0) + (a.ProfessionalAmount ?? 0)),
            totalShopAmount = completed.Sum(a => a.ShopAmount ?? 0),
            totalProfessionalAmount = completed.Sum(a => a.ProfessionalAmount ?? 0),
            count = completed.Count,
            pendingSettlementCount = pending.Count,
            pendingSettlementAmount,
            byDay,
            topClients,
            items = completed.Select(a => new
            {
                a.Id,
                a.ScheduledAt,
                clientName = a.ClientProfile?.User?.Name,
                serviceName = a.Service?.Name,
                serviceRevenue = (a.ShopAmount ?? 0) + (a.ProfessionalAmount ?? 0),
                shopAmount = a.ShopAmount ?? 0,
                professionalAmount = a.ProfessionalAmount ?? 0,
                commissionPercentSnapshot = a.ProfessionalCommissionPercentSnapshot,
                paymentReceivedBy = a.PaymentReceivedBy != null ? a.PaymentReceivedBy.ToString() : null,
            }),
        });
    }

    [HttpGet("me")]
    [Authorize(Roles = "Professional")]
    public async Task<IActionResult> GetMe([FromServices] AppDbContext db, CancellationToken ct)
    {
        var professional = await db.Set<Professional>()
            .Include(p => p.BarberProfile)
            .FirstOrDefaultAsync(p => p.UserId == UserId, ct);
        if (professional == null) return NotFound("Acesso de profissional não encontrado.");

        return Ok(new
        {
            professional.Id,
            professional.Name,
            professional.Phone,
            professional.PhotoUrl,
            professional.ProductCommissionPercent,
            professional.ServiceCommissionPercent,
            professional.MonthlyGoal,
            operationalStatus = professional.OperationalStatus.ToString(),
            barberProfileId = professional.BarberProfileId,
            shopName = professional.BarberProfile.ShopName,
            canOpenOperation = professional.BarberProfile.AllowProfessionalsToOpenOperation,
        });
    }

    [HttpPut("me/operational-status")]
    [Authorize(Roles = "Professional")]
    public async Task<IActionResult> SetMyOperationalStatus([FromBody] SetOperationalStatusInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        if (!Enum.TryParse<ProfessionalOperationalStatus>(input.Status, ignoreCase: true, out var status))
            return BadRequest("Status operacional inválido.");

        var professional = await db.Set<Professional>().FirstOrDefaultAsync(p => p.UserId == UserId, ct);
        if (professional == null) return NotFound("Acesso de profissional não encontrado.");

        professional.SetOperationalStatus(status);
        await db.SaveChangesAsync(ct);

        return Ok(new { operationalStatus = professional.OperationalStatus.ToString() });
    }

    // Dono pausando/reativando um profissional específico agindo por ele (ex: "Pausa Profissional"
    // nas Ações Rápidas da Central Operacional) — mesma validação que já muda status, só que o
    // dono escolhe QUEM em vez de mexer no próprio.
    [HttpPut("{id:guid}/operational-status")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> SetProfessionalOperationalStatus(Guid id, [FromBody] SetOperationalStatusInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        if (!Enum.TryParse<ProfessionalOperationalStatus>(input.Status, ignoreCase: true, out var status))
            return BadRequest("Status operacional inválido.");

        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().FirstOrDefaultAsync(p => p.Id == id, ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        professional.SetOperationalStatus(status);
        await db.SaveChangesAsync(ct);

        return Ok(new { operationalStatus = professional.OperationalStatus.ToString() });
    }

    [HttpPut("me/goal")]
    [Authorize(Roles = "Professional")]
    public async Task<IActionResult> SetMyGoal([FromBody] SetGoalInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        if (input.Amount is < 0 or > 1_000_000)
            return BadRequest("A meta mensal deve estar entre R$ 0 e R$ 1.000.000.");

        var professional = await db.Set<Professional>().FirstOrDefaultAsync(p => p.UserId == UserId, ct);
        if (professional == null) return NotFound("Acesso de profissional não encontrado.");

        professional.SetMonthlyGoal(input.Amount);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPut("{id:guid}/goal")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> SetProfessionalGoal(Guid id, [FromBody] SetGoalInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        if (input.Amount is < 0 or > 1_000_000)
            return BadRequest("A meta mensal deve estar entre R$ 0 e R$ 1.000.000.");

        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var professional = await db.Set<Professional>().FirstOrDefaultAsync(p => p.Id == id, ct);
        if (professional == null || professional.BarberProfileId != barber.Id) return NotFound();

        professional.SetMonthlyGoal(input.Amount);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // Entrega 3, Bloco 1.2 — disponibilidade individual do profissional. Dono da barbearia
    // configura; ownership (profissional pertence à barbearia autenticada) é checado dentro de
    // IAvailabilityService antes de qualquer leitura/escrita.
    [HttpGet("{id:guid}/availability")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<List<AvailabilityDayDto>>> GetProfessionalAvailability(Guid id, [FromServices] IAvailabilityService availabilityService, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try { return Ok(await availabilityService.GetProfessionalAsync(barber.Id, id, ct)); }
        catch (KeyNotFoundException) { return NotFound("Profissional não encontrado."); }
    }

    [HttpPut("{id:guid}/availability")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> SetProfessionalAvailability(Guid id, [FromBody] List<SetAvailabilityDayDto> days, [FromServices] IAvailabilityService availabilityService, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try
        {
            await availabilityService.SetProfessionalAsync(barber.Id, id, days, ct);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound("Profissional não encontrado."); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpDelete("{id:guid}/availability")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> DeleteProfessionalAvailability(Guid id, [FromServices] IAvailabilityService availabilityService, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try
        {
            await availabilityService.DeleteProfessionalOverridesAsync(barber.Id, id, ct);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound("Profissional não encontrado."); }
    }

    [HttpGet("{id:guid}/photos")]
    [AllowAnonymous]
    public async Task<IActionResult> GetPhotos(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var photos = await db.ProfessionalPhotos
            .Where(p => p.ProfessionalId == id && p.IsActive)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync(ct);

        return Ok(photos.Select(p => new { p.Id, p.Url, p.Description }));
    }

    [HttpPost("{id:guid}/photos")]
    [Authorize]
    public async Task<IActionResult> UploadPhoto(Guid id, IFormFile file, [FromQuery] string? description,
        [FromServices] AppDbContext db, CancellationToken ct)
    {
        if (file.Length == 0) return BadRequest("Arquivo inválido.");

        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null) return NotFound();

        if (!await CanManageProfessionalAsync(professional, ct)) return Forbid();

        using var stream = file.OpenReadStream();
        var url = await fileStorage.UploadAsync(stream, file.FileName, $"professionals/{professional.BarberProfileId}/{id}", ct);
        var photo = ProfessionalPhoto.Create(id, url, description);
        db.ProfessionalPhotos.Add(photo);
        await db.SaveChangesAsync(ct);
        return Ok(new { photo.Id, photo.Url, photo.Description });
    }

    [HttpDelete("{id:guid}/photos/{photoId:guid}")]
    [Authorize]
    public async Task<IActionResult> DeletePhoto(Guid id, Guid photoId, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var professional = await db.Set<Professional>().FindAsync([id], ct);
        if (professional == null) return NotFound();

        if (!await CanManageProfessionalAsync(professional, ct)) return Forbid();

        var photo = await db.ProfessionalPhotos.FindAsync([photoId], ct);
        if (photo == null || photo.ProfessionalId != id) return NotFound();

        photo.Deactivate();
        db.ProfessionalPhotos.Update(photo);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private async Task<bool> CanManageProfessionalAsync(Professional professional, CancellationToken ct)
    {
        if (User.IsInRole("Barber"))
        {
            var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
            return barber != null && professional.BarberProfileId == barber.Id;
        }
        if (User.IsInRole("Professional"))
            return professional.UserId == UserId;
        return false;
    }

    private static ProfessionalDto MapToDto(Professional p) => new(p.Id, p.Name, p.Phone, p.PhotoUrl, p.ProductCommissionPercent, p.ServiceCommissionPercent, p.MonthlyGoal);
}

public record CreateProfessionalInput(string Name, string? Phone, IFormFile? Photo, decimal? ProductCommissionPercent, decimal? ServiceCommissionPercent);

public record UpdateProfessionalInput(string Name, string? Phone, IFormFile? Photo, decimal? ProductCommissionPercent, decimal? ServiceCommissionPercent);

public record CreateProfessionalAccessInput(string Email, string Password);

public record ResetProfessionalPasswordInput(string Password);

public record SetServiceCommissionInput(decimal? ServiceCommissionPercent);

public record SetServiceEnabledInput(bool Enabled);

public record SetGoalInput(decimal Amount);

public record SetOperationalStatusInput(string Status);
