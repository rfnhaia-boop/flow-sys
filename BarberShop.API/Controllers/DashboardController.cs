using BarberShop.Application.DTOs;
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
public class DashboardController(AppDbContext db, IBarberRepository barberRepo) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<DashboardDto>> Get(CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var today = DateTime.Today;
        var monthStart = new DateTime(today.Year, today.Month, 1);

        var todayAppointments = await db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.Service)
            .Where(a => a.BarberProfileId == barber.Id &&
                        a.ScheduledAt.Date == today &&
                        a.Status != AppointmentStatus.Cancelled)
            .OrderBy(a => a.ScheduledAt)
            .ToListAsync(ct);

        var pendingCount = await db.Appointments.CountAsync(a =>
            a.BarberProfileId == barber.Id && a.Status == AppointmentStatus.Pending, ct);

        var monthlyClients = await db.Appointments
            .Where(a => a.BarberProfileId == barber.Id &&
                        a.ScheduledAt >= monthStart &&
                        a.Status == AppointmentStatus.Completed)
            .Select(a => a.ClientProfileId).Distinct().CountAsync(ct);

        var monthlyRevenue = await db.Appointments
            .Include(a => a.Service)
            .Where(a => a.BarberProfileId == barber.Id &&
                        a.ScheduledAt >= monthStart &&
                        a.Status == AppointmentStatus.Completed)
            .SumAsync(a => a.Service.Price, ct);

        var todayDtos = todayAppointments.Select(a => new AppointmentDto(
            a.Id, a.ClientProfileId, a.ClientProfile?.User?.Name ?? "", a.ClientProfile?.User?.Phone,
            a.BarberProfileId, barber.BarberName, barber.ShopName,
            a.ServiceId, a.Service?.Name ?? "", a.Service?.Price ?? 0, a.Service?.DurationMinutes ?? 0,
            a.ScheduledAt, a.EndsAt, a.Status.ToString(), a.Notes, a.CancellationReason, false, a.IsPaid, a.PaidAt)).ToList();

        return Ok(new DashboardDto(
            todayAppointments.Count, pendingCount, monthlyClients, monthlyRevenue,
            barber.AverageRating, todayDtos));
    }
}
