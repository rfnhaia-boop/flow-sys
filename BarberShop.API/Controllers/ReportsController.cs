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
[Authorize(Roles = "Barber")]
public class ReportsController(AppDbContext db, IBarberRepository barberRepo) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet("revenue")]
    public async Task<IActionResult> GetRevenue([FromQuery] int months = 6, CancellationToken ct = default)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var since = DateTime.UtcNow.AddMonths(-months);
        var appointments = await db.Appointments
            .Include(a => a.Service)
            .Include(a => a.ClientProfile).ThenInclude(cp => cp.User)
            .Where(a =>
                a.BarberProfileId == barber.Id &&
                a.Status == AppointmentStatus.Completed &&
                a.ScheduledAt >= since)
            .ToListAsync(ct);

        // Receita líquida de fato: serviço + upsells/vendas extras - desconto de cupom aplicado.
        decimal EffectiveRevenue(Appointment a) =>
            (a.Service?.Price ?? 0) + a.UpsellsTotal - a.DiscountAmount;

        // Agrupa por mês
        var byMonth = appointments
            .GroupBy(a => new { a.ScheduledAt.Year, a.ScheduledAt.Month })
            .Select(g => new
            {
                month = $"{g.Key.Month:00}/{g.Key.Year}",
                revenue = g.Sum(EffectiveRevenue),
                appointments = g.Count(),
                clients = g.Select(a => a.ClientProfileId).Distinct().Count()
            })
            .OrderBy(x => x.month)
            .ToList();

        // Por serviço
        var byService = appointments
            .GroupBy(a => a.Service?.Name ?? "Desconhecido")
            .Select(g => new
            {
                service = g.Key,
                count = g.Count(),
                revenue = g.Sum(a => a.Service?.Price ?? 0)
            })
            .OrderByDescending(x => x.revenue)
            .Take(8)
            .ToList();

        // Por dia da semana
        var byWeekday = appointments
            .GroupBy(a => a.ScheduledAt.DayOfWeek)
            .Select(g => new
            {
                day = g.Key.ToString(),
                count = g.Count()
            })
            .OrderBy(x => x.day)
            .ToList();

        // Por categoria de serviço
        var byCategory = appointments
            .GroupBy(a => a.Service?.Category ?? "Outros")
            .Select(g => new
            {
                category = g.Key,
                count = g.Count(),
                revenue = g.Sum(EffectiveRevenue)
            })
            .OrderByDescending(x => x.revenue)
            .ToList();

        // Por faixa horária (hora local BRT = UTC - 3h)
        var byHour = appointments
            .GroupBy(a => a.ScheduledAt.AddHours(-3).Hour)
            .Select(g => new
            {
                hour = g.Key,
                count = g.Count()
            })
            .OrderBy(x => x.hour)
            .ToList();

        // Clientes da barbearia (todos os profissionais + atendimento direto), pra reter a base mesmo se um profissional sair
        var topClientsBase = appointments
            .Where(a => a.ClientProfile?.User != null)
            .GroupBy(a => a.ClientProfileId)
            .Select(g => new
            {
                clientProfileId = g.Key,
                clientUserId = g.First().ClientProfile!.UserId,
                name = g.First().ClientProfile!.User.Name,
                phone = g.First().ClientProfile!.User.Phone,
                appointmentCount = g.Count(),
                totalSpent = g.Sum(EffectiveRevenue),
                lastVisit = g.Max(a => a.ScheduledAt),
            })
            .OrderByDescending(x => x.appointmentCount)
            .ThenByDescending(x => x.totalSpent)
            .Take(30)
            .ToList();

        // Quantos cupons dessa barbearia cada cliente já recebeu (brinde já dado)
        var topClientUserIds = topClientsBase.Select(c => c.clientUserId).ToList();
        var couponsGivenByUser = (await db.Set<UserCoupon>()
                .Include(uc => uc.Coupon)
                .Where(uc => topClientUserIds.Contains(uc.UserId) && uc.Coupon.TargetBarberId == barber.Id)
                .ToListAsync(ct))
            .GroupBy(uc => uc.UserId)
            .ToDictionary(g => g.Key, g => g.Count());

        var topClients = topClientsBase
            .Select(c => new
            {
                c.clientProfileId,
                c.clientUserId,
                c.name,
                c.phone,
                c.appointmentCount,
                c.totalSpent,
                c.lastVisit,
                couponsReceived = couponsGivenByUser.GetValueOrDefault(c.clientUserId, 0),
            })
            .ToList();

        var totalRevenue = appointments.Sum(EffectiveRevenue);
        var totalClients = appointments.Select(a => a.ClientProfileId).Distinct().Count();
        var avgTicket = appointments.Count > 0 ? totalRevenue / appointments.Count : 0;

        return Ok(new
        {
            summary = new { totalRevenue, totalAppointments = appointments.Count, totalClients, avgTicket },
            byMonth,
            byService,
            byWeekday,
            byCategory,
            byHour,
            topClients
        });
    }
}
