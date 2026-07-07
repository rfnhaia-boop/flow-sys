using BarberShop.Application.DTOs;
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
public class AvailabilityController(IBarberRepository barberRepo, AppDbContext db) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<IEnumerable<AvailabilityDto>>> Get(CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var avails = await db.Availabilities
            .Where(a => a.BarberProfileId == barber.Id)
            .OrderBy(a => a.DayOfWeek)
            .ToListAsync(ct);

        return Ok(avails.Select(a => new AvailabilityDto(
            a.Id, a.DayOfWeek.ToString(), a.StartTime.ToString(@"hh\:mm"),
            a.EndTime.ToString(@"hh\:mm"), a.SlotIntervalMinutes, a.IsWorking)));
    }

    [HttpPut]
    public async Task<IActionResult> SetAvailability([FromBody] List<SetAvailabilityDto> dtos, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        // Remove todas e recria
        var existing = db.Availabilities.Where(a => a.BarberProfileId == barber.Id);
        db.Availabilities.RemoveRange(existing);

        foreach (var dto in dtos)
        {
            if (!Enum.TryParse<DayOfWeekEnum>(dto.DayOfWeek, out var day)) continue;
            var avail = Availability.Create(
                barber.Id, day,
                TimeSpan.Parse(dto.StartTime),
                TimeSpan.Parse(dto.EndTime),
                dto.SlotIntervalMinutes);
            if (!dto.IsWorking) avail.Update(TimeSpan.Parse(dto.StartTime), TimeSpan.Parse(dto.EndTime), false, dto.SlotIntervalMinutes);
            db.Availabilities.Add(avail);
        }

        await db.SaveChangesAsync(ct);
        return NoContent();
    }
}
