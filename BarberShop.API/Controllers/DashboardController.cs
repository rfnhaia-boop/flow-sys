using BarberShop.Application.DTOs;
using BarberShop.Domain.Common;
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

        var brtToday = BrtDate.ToBrtCalendarDate(DateTime.UtcNow);
        var today = BrtDate.DayStartUtc(brtToday);
        var tomorrow = BrtDate.DayEndUtc(brtToday);
        var monthStart = BrtDate.DayStartUtc(new DateTime(brtToday.Year, brtToday.Month, 1, 0, 0, 0, DateTimeKind.Utc));

        var todayAppointments = await db.Appointments
            .Include(a => a.ClientProfile).ThenInclude(c => c.User)
            .Include(a => a.Service)
            .Include(a => a.UpsellItems)
            .Include(a => a.Professional)
            .Where(a => a.BarberProfileId == barber.Id &&
                        a.ScheduledAt >= today && a.ScheduledAt < tomorrow &&
                        a.Status != AppointmentStatus.Cancelled)
            .OrderBy(a => a.ScheduledAt)
            .ToListAsync(ct);

        var pendingCount = await db.Appointments.CountAsync(a =>
            a.BarberProfileId == barber.Id && a.Status == AppointmentStatus.Pending, ct);

        // SQLite não traduz Sum(decimal) em SQL — soma em memória após carregar
        var monthlyCompleted = await db.Appointments
            .Include(a => a.Service)
            .Where(a => a.BarberProfileId == barber.Id &&
                        a.ScheduledAt >= monthStart &&
                        a.Status == AppointmentStatus.Completed)
            .ToListAsync(ct);

        var monthlyClients = monthlyCompleted.Select(a => a.ClientProfileId).Distinct().Count();
        var monthlyRevenue = monthlyCompleted.Sum(a => (a.Service?.Price ?? 0) + a.UpsellsTotal);

        var todayDtos = todayAppointments.Select(a => new AppointmentDto(
            a.Id, a.ClientProfileId, a.ClientProfile?.User?.Name ?? "", a.ClientProfile?.User?.Phone,
            a.ClientProfile?.User?.ProfilePhotoUrl,
            a.BarberProfileId, barber.BarberName, barber.ShopName,
            a.ServiceId, a.Service?.Name ?? "", a.Service?.Price ?? 0, a.Service?.DurationMinutes ?? 0, a.Service?.ImageUrl,
            a.ScheduledAt, a.EndsAt, a.Status.ToString(), a.Notes, a.CancellationReason, false, a.IsPaid, a.PaidAt,
            UpsellsTotal: a.UpsellsTotal,
            UpsellItems: a.UpsellItems?.Select(u => new AppointmentUpsellItemDto(u.Id, u.ItemType.ToString(), u.Name, u.OriginalPrice, u.DiscountPercent, u.FinalPrice, u.ProductId, u.Quantity, u.IsPdvSale)).ToList(),
            StartedAt: a.StartedAt, CompletedAt: a.CompletedAt,
            ProfessionalId: a.ProfessionalId, ProfessionalName: a.Professional?.Name)).ToList();

        return Ok(new DashboardDto(
            todayAppointments.Count, pendingCount, monthlyClients, monthlyRevenue,
            barber.AverageRating, todayDtos));
    }
}
