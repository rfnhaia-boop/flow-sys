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
            .Where(a =>
                a.BarberProfileId == barber.Id &&
                a.Status == AppointmentStatus.Completed &&
                a.ScheduledAt >= since)
            .ToListAsync(ct);

        // Agrupa por mês
        var byMonth = appointments
            .GroupBy(a => new { a.ScheduledAt.Year, a.ScheduledAt.Month })
            .Select(g => new
            {
                month = $"{g.Key.Month:00}/{g.Key.Year}",
                revenue = g.Sum(a => a.Service?.Price ?? 0),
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

        var totalRevenue = appointments.Sum(a => a.Service?.Price ?? 0);
        var totalClients = appointments.Select(a => a.ClientProfileId).Distinct().Count();
        var avgTicket = appointments.Count > 0 ? totalRevenue / appointments.Count : 0;

        return Ok(new
        {
            summary = new { totalRevenue, totalAppointments = appointments.Count, totalClients, avgTicket },
            byMonth,
            byService,
            byWeekday
        });
    }
}
