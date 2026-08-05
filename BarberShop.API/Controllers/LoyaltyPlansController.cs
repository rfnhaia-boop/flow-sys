using BarberShop.Application.DTOs;
using BarberShop.Application.DTOs.Loyalty;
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
public class LoyaltyPlansController(IBarberRepository barberRepo) : ControllerBase
{
    private Guid? GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return Guid.TryParse(claim, out var id) ? id : null;
    }

    private static LoyaltyPlanDto ToDto(LoyaltyPlan p) => new()
    {
        Id = p.Id,
        BarberProfileId = p.BarberProfileId,
        Name = p.Name,
        Description = p.Description,
        MonthlyPrice = p.MonthlyPrice,
        CutsPerMonth = p.CutsPerMonth,
        IsActive = p.IsActive,
        EligibleServiceIds = p.EligibleServices.Select(es => es.ServiceId).ToList(),
        EligibleServiceNames = p.EligibleServices.Select(es => es.Service?.Name ?? "").Where(n => n != "").ToList(),
    };

    // Listagem pública — usada na página do cliente (/b/:id) pra mostrar os planos disponíveis.
    [HttpGet("barber/{barberProfileId:guid}")]
    public async Task<IActionResult> GetPublicPlans(Guid barberProfileId, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var plans = await db.LoyaltyPlans
            .Include(p => p.EligibleServices).ThenInclude(es => es.Service)
            .Where(p => p.BarberProfileId == barberProfileId && p.IsActive)
            .ToListAsync(ct);

        return Ok(plans.Select(ToDto));
    }

    [Authorize(Roles = "Barber")]
    [HttpGet("my")]
    public async Task<IActionResult> GetMyPlans([FromServices] AppDbContext db, CancellationToken ct)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var barber = await barberRepo.GetByUserIdAsync(userId.Value, ct);
        if (barber == null) return NotFound();

        var plans = await db.LoyaltyPlans
            .Include(p => p.EligibleServices).ThenInclude(es => es.Service)
            .Where(p => p.BarberProfileId == barber.Id)
            .ToListAsync(ct);

        return Ok(plans.Select(ToDto));
    }

    [Authorize(Roles = "Barber")]
    [HttpPost]
    public async Task<IActionResult> CreatePlan([FromBody] UpsertLoyaltyPlanDto dto, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var barber = await barberRepo.GetByUserIdAsync(userId.Value, ct);
        if (barber == null) return NotFound();

        if (dto.EligibleServiceIds.Count == 0)
            return BadRequest("Selecione ao menos um serviço elegível para o plano.");

        var validServiceIds = barber.Services.Select(s => s.Id).ToHashSet();
        if (dto.EligibleServiceIds.Any(id => !validServiceIds.Contains(id)))
            return BadRequest("Um ou mais serviços não pertencem à sua barbearia.");

        var plan = new LoyaltyPlan(barber.Id, dto.Name, dto.Description, dto.MonthlyPrice, dto.CutsPerMonth);
        db.LoyaltyPlans.Add(plan);
        await db.SaveChangesAsync(ct);

        foreach (var serviceId in dto.EligibleServiceIds)
            db.LoyaltyPlanServices.Add(new LoyaltyPlanService(plan.Id, serviceId));
        await db.SaveChangesAsync(ct);

        var created = await db.LoyaltyPlans.Include(p => p.EligibleServices).ThenInclude(es => es.Service)
            .FirstAsync(p => p.Id == plan.Id, ct);
        return Ok(ToDto(created));
    }

    [Authorize(Roles = "Barber")]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdatePlan(Guid id, [FromBody] UpsertLoyaltyPlanDto dto, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var barber = await barberRepo.GetByUserIdAsync(userId.Value, ct);
        if (barber == null) return NotFound();

        var plan = await db.LoyaltyPlans.Include(p => p.EligibleServices)
            .FirstOrDefaultAsync(p => p.Id == id, ct);
        if (plan == null || plan.BarberProfileId != barber.Id) return NotFound();

        if (dto.EligibleServiceIds.Count == 0)
            return BadRequest("Selecione ao menos um serviço elegível para o plano.");

        var validServiceIds = barber.Services.Select(s => s.Id).ToHashSet();
        if (dto.EligibleServiceIds.Any(sid => !validServiceIds.Contains(sid)))
            return BadRequest("Um ou mais serviços não pertencem à sua barbearia.");

        plan.Update(dto.Name, dto.Description, dto.MonthlyPrice, dto.CutsPerMonth, dto.IsActive);

        db.LoyaltyPlanServices.RemoveRange(plan.EligibleServices);
        foreach (var serviceId in dto.EligibleServiceIds)
            db.LoyaltyPlanServices.Add(new LoyaltyPlanService(plan.Id, serviceId));

        await db.SaveChangesAsync(ct);

        var updated = await db.LoyaltyPlans.Include(p => p.EligibleServices).ThenInclude(es => es.Service)
            .FirstAsync(p => p.Id == plan.Id, ct);
        return Ok(ToDto(updated));
    }

    // Cliente solicita assinatura — fica pendente até o barbeiro confirmar o pagamento manualmente.
    [Authorize]
    [HttpPost("{planId:guid}/subscribe")]
    public async Task<IActionResult> Subscribe(Guid planId, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var plan = await db.LoyaltyPlans.FirstOrDefaultAsync(p => p.Id == planId && p.IsActive, ct);
        if (plan == null) return NotFound("Plano não encontrado ou inativo.");

        var clientProfile = await db.ClientProfiles.FirstOrDefaultAsync(c => c.UserId == userId.Value, ct);
        if (clientProfile == null) return NotFound("Perfil de cliente não encontrado.");

        var hasActiveOrPending = await db.ClientLoyaltySubscriptions.AnyAsync(s =>
            s.ClientProfileId == clientProfile.Id && s.LoyaltyPlanId == planId &&
            (s.Status == LoyaltySubscriptionStatus.Active || s.Status == LoyaltySubscriptionStatus.PendingPayment), ct);
        if (hasActiveOrPending)
            return BadRequest("Você já tem uma assinatura ativa ou pendente para este plano.");

        var subscription = ClientLoyaltySubscription.Request(clientProfile.Id, planId, plan.BarberProfileId);
        db.ClientLoyaltySubscriptions.Add(subscription);
        await db.SaveChangesAsync(ct);

        return Ok(new { subscription.Id, subscription.Status });
    }

    // Assinaturas do próprio cliente logado (qualquer barbearia).
    [Authorize]
    [HttpGet("subscriptions/my")]
    public async Task<IActionResult> GetMySubscriptions([FromServices] AppDbContext db, CancellationToken ct)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var clientProfile = await db.ClientProfiles.FirstOrDefaultAsync(c => c.UserId == userId.Value, ct);
        if (clientProfile == null) return Ok(Array.Empty<ClientLoyaltySubscriptionDto>());

        var subs = await db.ClientLoyaltySubscriptions
            .Include(s => s.LoyaltyPlan).ThenInclude(p => p!.EligibleServices).ThenInclude(es => es.Service)
            .Include(s => s.ClientProfile).ThenInclude(c => c!.User)
            .Where(s => s.ClientProfileId == clientProfile.Id)
            .ToListAsync(ct);

        return Ok(subs.Select(ToSubscriptionDto));
    }

    // Assinaturas da barbearia logada (pra confirmar pagamento pendente / acompanhar ativas).
    [Authorize(Roles = "Barber")]
    [HttpGet("subscriptions/barber")]
    public async Task<IActionResult> GetBarberSubscriptions([FromServices] AppDbContext db, CancellationToken ct)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var barber = await barberRepo.GetByUserIdAsync(userId.Value, ct);
        if (barber == null) return NotFound();

        var subs = await db.ClientLoyaltySubscriptions
            .Include(s => s.LoyaltyPlan).ThenInclude(p => p!.EligibleServices).ThenInclude(es => es.Service)
            .Include(s => s.ClientProfile).ThenInclude(c => c!.User)
            .Where(s => s.BarberProfileId == barber.Id)
            .ToListAsync(ct);

        return Ok(subs.Select(ToSubscriptionDto));
    }

    // Agendamento recorrente — cliente já escolheu os dias/horários (frontend calcula as datas
    // dentro do período atual da assinatura) e o backend tenta criar cada atendimento reusando
    // exatamente o mesmo fluxo/validação de um agendamento avulso (conflito de horário,
    // disponibilidade do profissional, consumo do corte do plano). Datas que baterem no limite
    // de cortes ou em conflito de horário voltam como falha, sem derrubar as que deram certo.
    [Authorize]
    [HttpPost("subscriptions/{id:guid}/recurring-bookings")]
    public async Task<IActionResult> CreateRecurringBookings(Guid id, [FromBody] RecurringBookingRequestDto dto,
        [FromServices] AppDbContext db, [FromServices] IAppointmentService appointmentService, CancellationToken ct)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var subscription = await db.ClientLoyaltySubscriptions.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (subscription == null) return NotFound();

        var clientProfile = await db.ClientProfiles.FirstOrDefaultAsync(c => c.UserId == userId.Value, ct);
        if (clientProfile == null || subscription.ClientProfileId != clientProfile.Id) return Forbid();
        if (subscription.Status != LoyaltySubscriptionStatus.Active) return BadRequest("Assinatura não está ativa.");

        var eligible = await db.LoyaltyPlanServices.AnyAsync(
            s => s.LoyaltyPlanId == subscription.LoyaltyPlanId && s.ServiceId == dto.ServiceId, ct);
        if (!eligible) return BadRequest("Esse serviço não é coberto pelo plano.");

        if (dto.ScheduledAts.Count == 0) return BadRequest("Selecione ao menos um horário.");

        var results = new List<RecurringBookingItemResultDto>();
        foreach (var scheduledAt in dto.ScheduledAts.OrderBy(d => d))
        {
            try
            {
                var appointment = await appointmentService.CreateAsync(userId.Value, new CreateAppointmentDto(
                    subscription.BarberProfileId, dto.ServiceId, scheduledAt, null, null, dto.ProfessionalId, null, subscription.Id), ct);
                results.Add(new RecurringBookingItemResultDto { ScheduledAt = scheduledAt, Success = true, AppointmentId = appointment.Id });
            }
            catch (Exception ex)
            {
                results.Add(new RecurringBookingItemResultDto { ScheduledAt = scheduledAt, Success = false, Error = ex.Message });
            }
        }

        return Ok(results);
    }

    [Authorize(Roles = "Barber")]
    [HttpPut("subscriptions/{id:guid}/confirm-payment")]
    public async Task<IActionResult> ConfirmPayment(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var barber = await barberRepo.GetByUserIdAsync(userId.Value, ct);
        if (barber == null) return NotFound();

        var subscription = await db.ClientLoyaltySubscriptions.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (subscription == null || subscription.BarberProfileId != barber.Id) return NotFound();

        try
        {
            subscription.ConfirmPayment(userId.Value);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }

        await db.SaveChangesAsync(ct);
        return Ok(new { subscription.Id, subscription.Status });
    }

    [Authorize]
    [HttpPut("subscriptions/{id:guid}/cancel")]
    public async Task<IActionResult> CancelSubscription(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var userId = GetUserId();
        if (userId == null) return Unauthorized();

        var subscription = await db.ClientLoyaltySubscriptions.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (subscription == null) return NotFound();

        var barber = await barberRepo.GetByUserIdAsync(userId.Value, ct);
        var clientProfile = await db.ClientProfiles.FirstOrDefaultAsync(c => c.UserId == userId.Value, ct);

        var isOwningBarber = barber != null && subscription.BarberProfileId == barber.Id;
        var isOwningClient = clientProfile != null && subscription.ClientProfileId == clientProfile.Id;
        if (!isOwningBarber && !isOwningClient) return Forbid();

        subscription.Cancel();
        await db.SaveChangesAsync(ct);
        return Ok(new { subscription.Id, subscription.Status });
    }

    private static ClientLoyaltySubscriptionDto ToSubscriptionDto(ClientLoyaltySubscription s) => new()
    {
        Id = s.Id,
        LoyaltyPlanId = s.LoyaltyPlanId,
        LoyaltyPlanName = s.LoyaltyPlan?.Name ?? "",
        MonthlyPrice = s.LoyaltyPlan?.MonthlyPrice ?? 0,
        CutsPerMonth = s.LoyaltyPlan?.CutsPerMonth,
        ClientProfileId = s.ClientProfileId,
        ClientName = s.ClientProfile?.User?.Name ?? "",
        BarberProfileId = s.BarberProfileId,
        Status = s.Status.ToString(),
        StartedAt = s.StartedAt,
        CurrentPeriodStart = s.CurrentPeriodStart,
        CurrentPeriodEnd = s.CurrentPeriodEnd,
        CutsUsedThisPeriod = s.CutsUsedThisPeriod,
        CutsRemainingThisPeriod = s.LoyaltyPlan?.CutsPerMonth.HasValue == true
            ? Math.Max(0, s.LoyaltyPlan.CutsPerMonth!.Value - s.CutsUsedThisPeriod)
            : null,
        EligibleServiceIds = s.LoyaltyPlan?.EligibleServices.Select(es => es.ServiceId).ToList() ?? [],
        EligibleServiceNames = s.LoyaltyPlan?.EligibleServices.Select(es => es.Service?.Name ?? "").Where(n => n != "").ToList() ?? [],
    };
}
