using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Barber")]
public class AvailabilityController(IAvailabilityService availabilityService, IBarberRepository barberRepo) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<List<AvailabilityDayDto>>> Get(CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        return Ok(await availabilityService.GetGeneralAsync(barber.Id, ct));
    }

    [HttpPut]
    public async Task<IActionResult> SetAvailability([FromBody] List<SetAvailabilityDayDto> days, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        await availabilityService.SetGeneralAsync(barber.Id, days, ct);
        return NoContent();
    }
}
